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
import { DEFAULT_FOCUS_PROXIMITY_VALUE } from '../../constants';
import { usePlotContext } from '../../context/PlotContext';
import { createInteractionPlugin } from '../../interaction/plugin';
import { createInteractionStore } from '../../interaction/store';
import {
	DashboardCursorSync,
	HitKind,
	type HitResolver,
	type SeriesHit,
	SyncTooltipFilterMode,
} from '../../interaction/types';
import { TooltipPluginProps } from './types';
import {
	buildClickData,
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
	syncMode = DashboardCursorSync.None,
	syncKey = '_tooltip_sync_global_',
	syncMetadata,
	canPinTooltip = false,
	onClick,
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
	const propsRef = useRef({ onClick, onPinChange, syncMetadata });
	propsRef.current = { onClick, onPinChange, syncMetadata };
	const hasClickHandler = onClick != null || canPinTooltip;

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
		state.unpin();
		// Cleared here too, so the tooltip is gone before uPlot's cursor hook echoes it.
		store.setState({ hit: null });
		state.plot?.setCursor({ left: -10, top: -10 });
	}, [store]);

	const pin = useCallback((): void => {
		store.getState().pin();
	}, [store]);

	// A pinned tooltip re-pins on the picked series, so the chart highlight and
	// the docked actions follow it.
	const selectSeries = useCallback(
		(seriesIndex: number): void => {
			const state = store.getState();
			if (!state.pinned || !state.plot) {
				return;
			}
			const hit: SeriesHit = {
				kind: HitKind.Series,
				key: `series:${seriesIndex}`,
				data: { seriesIndex },
			};
			store.setState({
				pinned: { cursor: state.pinned.cursor, hit },
				focus: { seriesIndex, by: 'tooltip' },
			});
			state.plot.setSeries(seriesIndex, { focus: true });
		},
		[store],
	);

	// While pinned the plot is inert: uPlot's lock holds the crosshair, and with no
	// pointer events it neither highlights nor drag-selects. A press on it lands
	// outside the tooltip, which lets go.
	useEffect((): void => {
		if (plot) {
			plot.cursor._lock = isPinned;
			plot.over.style.pointerEvents = isPinned ? 'none' : '';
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
		const onKeyDown = (event: KeyboardEvent): void => {
			if (event.key === 'Escape' && store.getState().pinned) {
				dismiss();
			}
		};
		document.addEventListener('keydown', onKeyDown, true);
		return (): void => {
			document.removeEventListener('keydown', onKeyDown, true);
		};
	}, [canPinTooltip, store, dismiss]);

	useEffect((): (() => void) | undefined => {
		if (!plot || !hasClickHandler) {
			return undefined;
		}
		const onOverClick = (event: MouseEvent): void => {
			const state = store.getState();
			if (event.target !== plot.over || !state.hit || !state.cursor) {
				return;
			}
			if (canPinTooltip) {
				pin();
				return;
			}
			propsRef.current.onClick?.(
				buildClickData(plot, state.cursor, state.focus.seriesIndex, state.hit),
			);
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
				? buildClickData(
						plot,
						pinned.cursor,
						pinned.hit.kind === HitKind.Series
							? (pinned.hit as SeriesHit).data.seriesIndex
							: view.focusIndex,
						pinned.hit,
					)
				: null,
		// Frozen with the pin: focus is read from the pinned hit, not the live one.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[plot, pinned],
	);

	// A re-pin on another series reports the new point without an unpin between.
	const isPinReportedRef = useRef(false);
	useEffect((): void => {
		if (pinnedClickData) {
			isPinReportedRef.current = true;
			propsRef.current.onPinChange?.(pinnedClickData);
		} else if (isPinReportedRef.current) {
			isPinReportedRef.current = false;
			propsRef.current.onPinChange?.(null);
		}
	}, [pinnedClickData]);
	useEffect(
		(): (() => void) => (): void => {
			if (isPinReportedRef.current) {
				propsRef.current.onPinChange?.(null);
			}
		},
		[],
	);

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
		body = render({
			uPlotInstance: plot,
			dataIndexes: view.idxs,
			seriesIndex: view.focusIndex,
			isPinned,
			pinnedClick: pinnedClickData ?? undefined,
			selectSeries: isPinned ? selectSeries : undefined,
			dismiss,
			viaSync: view.viaSync,
			syncedSeriesIndexes: view.viaSync ? view.matchedSeries : null,
			syncFilterMode: syncMetadata?.filterMode ?? SyncTooltipFilterMode.Filtered,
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
