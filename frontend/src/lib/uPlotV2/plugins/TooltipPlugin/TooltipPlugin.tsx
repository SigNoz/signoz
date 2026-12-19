import {
	type ReactNode,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { createPortal } from 'react-dom';
import cx from 'classnames';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import logEvent from 'api/common/logEvent';
import { Events } from 'constants/events';

import { DEFAULT_FOCUS_PROXIMITY_VALUE } from '../../constants';
import { usePlotContext } from '../../context/PlotContext';
import { createInteractionPlugin } from '../../interaction/plugin';
import { createInteractionStore } from '../../interaction/store';
import {
	DashboardCursorSync,
	type HitResolver,
	SyncTooltipFilterMode,
} from '../../interaction/types';
import { DEFAULT_PIN_TOOLTIP_KEY, TooltipPluginProps } from './types';
import {
	buildClickData,
	isEditableTarget,
	isWindowShowingPlot,
	placeTooltip,
	type TooltipLayout,
	type TooltipSide,
} from './utils';

import Styles from './TooltipPlugin.module.scss';

// Keeps the tooltip through a brief focus gap between nearby points.
const HOVER_DISMISS_DELAY_MS = 100;

const NO_INDEXES: Array<number | null> = [];

export default function TooltipPlugin({
	config,
	render,
	maxWidth = 450,
	maxHeight = 600,
	syncMode = DashboardCursorSync.None,
	syncKey = '_tooltip_sync_global_',
	syncMetadata,
	pinnedTooltipElement,
	canPinTooltip = false,
	pinKey = DEFAULT_PIN_TOOLTIP_KEY,
	onClick,
	shouldPinOnClick,
	onPinChange,
	portalRoot: portalRootProp,
}: TooltipPluginProps): JSX.Element | null {
	const store = useMemo(createInteractionStore, []);
	const containerRef = useRef<HTMLDivElement>(null);
	const layoutRef = useRef<TooltipLayout>({ width: 0, height: 0 });
	const sideRef = useRef<TooltipSide>({
		horizontalOffset: 0,
		verticalOffset: 0,
	});
	// Read at event time, so the plugin never sees a stale callback.
	const propsRef = useRef({
		onClick,
		shouldPinOnClick,
		onPinChange,
		syncMetadata,
	});
	propsRef.current = { onClick, shouldPinOnClick, onPinChange, syncMetadata };
	const hasClickHandler = onClick != null || shouldPinOnClick != null;

	const [portalRoot, setPortalRoot] = useState<HTMLElement>(
		portalRootProp ??
			(document.fullscreenElement as HTMLElement) ??
			document.body,
	);

	const { getPlotInstance } = usePlotContext();

	useLayoutEffect((): (() => void) => {
		const syncable =
			syncMode !== DashboardCursorSync.None && config.scales[0]?.props.time;
		const plugin = createInteractionPlugin(store, {
			sync: syncable
				? {
						key: syncKey,
						mode: syncMode,
						getMeta: (): TooltipPluginProps['syncMetadata'] =>
							propsRef.current.syncMetadata,
					}
				: undefined,
		});
		config.setCursor({
			// The chart's own proximity stays, a disabled one included.
			focus: {
				prox: config.getCursorConfig().focus?.prox ?? DEFAULT_FOCUS_PROXIMITY_VALUE,
				dist: plugin.focusDistance,
			},
			...(plugin.cursorSync && { sync: plugin.cursorSync }),
		});
		const removers = [
			config.addHook('init', plugin.hooks.init),
			config.addHook('setSeries', plugin.hooks.setSeries),
			config.addHook('setCursor', plugin.hooks.setCursor),
			config.addHook('setLegend', plugin.hooks.setLegend),
			config.addHook('setData', plugin.hooks.setData),
			config.addHook('destroy', plugin.hooks.destroy),
		];
		// A plot that already exists fires no init for a late subscriber.
		const livePlot = getPlotInstance();
		if (livePlot) {
			plugin.hooks.init(livePlot);
		}
		return (): void => {
			removers.forEach((remove) => remove());
			plugin.dispose();
			// A rebuilt config brings a new plot; a pin on the old one must not outlive it.
			const plotOfConfig = store.getState().plot;
			if (plotOfConfig) {
				plugin.hooks.destroy(plotOfConfig);
			}
		};
	}, [config, store, syncMode, syncKey, getPlotInstance]);

	// The chart's resolvers, kept in step with the builder as they come and go.
	useLayoutEffect((): (() => void) => {
		const registered = new Map<HitResolver, () => void>();
		const sync = (): void => {
			const current = config.getHitResolvers();
			registered.forEach((remove, resolver) => {
				if (!current.includes(resolver)) {
					remove();
					registered.delete(resolver);
				}
			});
			current.forEach((resolver) => {
				if (!registered.has(resolver)) {
					registered.set(resolver, store.getState().addResolver(resolver));
				}
			});
		};
		sync();
		const unsubscribe = config.onHitResolversChange(sync);
		return (): void => {
			unsubscribe();
			registered.forEach((remove) => remove());
		};
	}, [config, store]);

	const view = useStore(
		store,
		useShallow((s) => {
			const cursor = s.pinned?.cursor ?? s.cursor;
			return {
				plot: s.plot,
				hit: s.pinned?.hit ?? s.hit,
				pinned: s.pinned,
				idxs: cursor?.idxs ?? NO_INDEXES,
				viaSync: cursor?.viaSync ?? false,
				focusIndex: s.focus.seriesIndex,
				syncShow: s.sync?.show ?? false,
				matchedSeries: s.sync?.matchedSeries ?? null,
			};
		}),
	);
	const { plot, hit, pinned } = view;
	const isPinned = pinned != null;

	const dismiss = useCallback((): void => {
		const state = store.getState();
		if (state.pinned) {
			logEvent(Events.TOOLTIP_UNPINNED, { id: config.getId() });
		}
		state.unpin();
		// Cleared here too, so the tooltip is gone before uPlot's cursor hook echoes it.
		store.setState({ hit: null });
		state.plot?.setCursor({ left: -10, top: -10 });
	}, [store, config]);

	const pin = useCallback((): void => {
		if (store.getState().pin()) {
			logEvent(Events.TOOLTIP_PINNED, { id: config.getId() });
		}
	}, [store, config]);

	// uPlot stops moving its cursor while locked, so the crosshair stays put.
	useEffect((): void => {
		if (plot) {
			plot.cursor._lock = isPinned;
		}
	}, [plot, isPinned]);

	useEffect((): (() => void) | undefined => {
		if (!isPinned) {
			return undefined;
		}
		const onMouseDown = (event: MouseEvent): void => {
			const target = event.target as Element | null;
			if (
				containerRef.current?.contains(target) ||
				target?.closest?.('[data-pinned="true"]') != null
			) {
				return;
			}
			dismiss();
		};
		document.addEventListener('mousedown', onMouseDown, true);
		return (): void => {
			document.removeEventListener('mousedown', onMouseDown, true);
		};
	}, [isPinned, dismiss]);

	useEffect((): (() => void) | undefined => {
		if (!canPinTooltip) {
			return undefined;
		}
		// Escape only releases; the pin key toggles. Other keys never dismiss.
		const onKeyDown = (event: KeyboardEvent): void => {
			if (isEditableTarget(event.target)) {
				return;
			}
			const state = store.getState();
			if (event.key === 'Escape') {
				if (state.pinned) {
					dismiss();
				}
				return;
			}
			if (event.key.toLowerCase() !== pinKey.toLowerCase()) {
				return;
			}
			if (state.pinned) {
				dismiss();
				return;
			}
			const { cursor } = state;
			// A crosshair-synced chart has a hit but shows no tooltip to pin.
			const showing =
				!cursor?.viaSync ||
				(syncMode === DashboardCursorSync.Tooltip && state.sync?.show === true);
			if (state.hit && cursor && cursor.left >= 0 && cursor.top >= 0 && showing) {
				pin();
			}
		};
		document.addEventListener('keydown', onKeyDown, true);
		return (): void => {
			document.removeEventListener('keydown', onKeyDown, true);
		};
	}, [canPinTooltip, pinKey, syncMode, store, dismiss, pin]);

	useEffect((): (() => void) | undefined => {
		if (!plot || !hasClickHandler) {
			return undefined;
		}
		const onOverClick = (event: MouseEvent): void => {
			const state = store.getState();
			if (event.target !== plot.over || !state.hit || !state.cursor) {
				return;
			}
			const clickData = buildClickData(
				plot,
				state.cursor,
				state.focus.seriesIndex,
				state.hit,
			);
			const current = propsRef.current;
			if (canPinTooltip && current.shouldPinOnClick?.(clickData)) {
				pin();
				return;
			}
			current.onClick?.(clickData);
		};
		plot.over.addEventListener('click', onOverClick);
		return (): void => {
			plot.over.removeEventListener('click', onOverClick);
		};
	}, [plot, hasClickHandler, canPinTooltip, store, pin]);

	useEffect((): (() => void) => {
		const onScroll = (event: Event): void => {
			const state = store.getState();
			if (
				state.plot &&
				(state.hit || state.pinned) &&
				event.target instanceof Node &&
				event.target.contains(state.plot.root)
			) {
				dismiss();
			}
		};
		const onResize = (): void => {
			const state = store.getState();
			if (state.plot && !state.pinned) {
				state.plot.setCursor({ left: -10, top: -10 });
			}
		};
		window.addEventListener('scroll', onScroll, true);
		window.addEventListener('resize', onResize);
		return (): void => {
			window.removeEventListener('scroll', onScroll, true);
			window.removeEventListener('resize', onResize);
		};
	}, [store, dismiss]);

	// Placement bypasses React: it runs on every cursor move and on the
	// tooltip's own size changes.
	useEffect((): (() => void) | undefined => {
		const element = containerRef.current;
		if (!plot || !element) {
			return undefined;
		}
		let frame: number | null = null;
		const place = (): void => {
			frame = null;
			const state = store.getState();
			const cursor = state.pinned?.cursor ?? state.cursor;
			const target = state.pinned?.hit ?? state.hit;
			if (!state.plot || !cursor || !target) {
				return;
			}
			placeTooltip(
				element,
				state.plot,
				target.anchor ?? cursor,
				layoutRef.current,
				sideRef.current,
			);
		};
		const schedule = (): void => {
			frame ??= requestAnimationFrame(place);
		};
		const observer = new ResizeObserver((entries): void => {
			for (const entry of entries) {
				const box = entry.borderBoxSize?.[0];
				layoutRef.current = box
					? { width: box.inlineSize, height: box.blockSize }
					: { width: entry.contentRect.width, height: entry.contentRect.height };
			}
			schedule();
		});
		observer.observe(element);
		const unsubscribe = store.subscribe(schedule);
		schedule();
		return (): void => {
			unsubscribe();
			observer.disconnect();
			if (frame != null) {
				cancelAnimationFrame(frame);
			}
		};
		// A new portal root mounts a new container, which this has to follow.
	}, [plot, store, portalRoot]);

	const resolvePortalRoot = useCallback((): void => {
		setPortalRoot(
			portalRootProp ??
				(document.fullscreenElement as HTMLElement) ??
				document.body,
		);
	}, [portalRootProp]);

	useLayoutEffect((): (() => void) => {
		resolvePortalRoot();
		document.addEventListener('fullscreenchange', resolvePortalRoot);
		return (): void => {
			document.removeEventListener('fullscreenchange', resolvePortalRoot);
		};
	}, [resolvePortalRoot]);

	const pinnedClickData = useMemo(
		() =>
			plot && pinned
				? buildClickData(plot, pinned.cursor, view.focusIndex, pinned.hit)
				: null,
		// Frozen with the pin: focus is ignored while pinned.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[plot, pinned],
	);

	useEffect((): (() => void) | undefined => {
		if (!pinnedClickData) {
			return undefined;
		}
		propsRef.current.onPinChange?.(pinnedClickData);
		return (): void => propsRef.current.onPinChange?.(null);
	}, [pinnedClickData]);

	const hoverVisible =
		hit != null &&
		plot != null &&
		(!view.viaSync ||
			(syncMode === DashboardCursorSync.Tooltip &&
				view.syncShow &&
				isWindowShowingPlot(plot)));
	const hasContent = isPinned || hoverVisible;

	// The last body stays up from the first render without content until this expires.
	const [graceExpired, setGraceExpired] = useState(false);
	useEffect((): (() => void) | undefined => {
		if (hasContent) {
			setGraceExpired(false);
			return undefined;
		}
		const timer = setTimeout(() => setGraceExpired(true), HOVER_DISMISS_DELAY_MS);
		return (): void => clearTimeout(timer);
	}, [hasContent]);

	const lastBodyRef = useRef<ReactNode>(null);
	let body: ReactNode = null;
	if (hasContent && plot && hit) {
		body =
			isPinned && pinnedTooltipElement != null && pinnedClickData != null
				? pinnedTooltipElement(pinnedClickData)
				: render({
						uPlotInstance: plot,
						dataIndexes: view.idxs,
						seriesIndex: view.focusIndex,
						isPinned,
						dismiss,
						viaSync: view.viaSync,
						syncedSeriesIndexes: view.viaSync ? view.matchedSeries : null,
						syncFilterMode:
							syncMetadata?.filterMode ?? SyncTooltipFilterMode.Filtered,
						hit,
					});
		lastBodyRef.current = body;
	} else if (!graceExpired) {
		body = lastBodyRef.current;
	} else {
		lastBodyRef.current = null;
	}
	const isTooltipVisible = body != null;

	if (!plot) {
		return null;
	}

	return createPortal(
		<div
			className={cx(Styles.tooltipPluginContainer, {
				[Styles.visible]: isTooltipVisible,
			})}
			style={{
				maxWidth: `${maxWidth}px`,
				maxHeight: `${maxHeight}px`,
				pointerEvents: isPinned ? 'all' : 'none',
			}}
			aria-live="polite"
			aria-atomic="true"
			aria-hidden={!isTooltipVisible}
			ref={containerRef}
			data-pinned={isPinned}
			data-testid="tooltip-plugin-container"
		>
			{body}
		</div>,
		portalRoot,
	);
}
