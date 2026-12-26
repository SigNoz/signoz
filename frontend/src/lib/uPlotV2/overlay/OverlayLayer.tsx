import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useReducer,
	useRef,
	useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useStore } from 'zustand';
import type uPlot from 'uplot';

import { usePlotContext } from '../context/PlotContext';
import { getInteractionStore } from '../interaction/registry';
import { createInteractionStore } from '../interaction/store';
import { type HitResolver, HitPriority } from '../interaction/types';
import {
	BADGE_GAP_PX,
	DEFAULT_HIT_TOLERANCE_PX,
	FALLBACK_BADGE_SIZE_PX,
} from './constants';
import {
	getOverlayHitKey,
	layoutBadgeRows,
	resolveOverlayHit,
} from './geometry';
import { layoutGroups } from './layout';
import OverlayMark from './OverlayMark';
import type {
	DrawnGroup,
	OverlayHit,
	OverlayHitArea,
	OverlayLayerProps,
	Size,
} from './types';

import Styles from './OverlayLayer.module.scss';

/** Stands in while the plot has no interaction store, so nothing is ever hovered. */
const IDLE_STORE = createInteractionStore();

/**
 * Marks over the plot, on the x scale: points as dashed lines with a badge at each
 * end, ranges as bands. React in the plot's overlay element, so the styling comes
 * from the theme tokens. Points at one value draw as a stack; with `clusterPx`,
 * points close on screen as a cluster. Hover comes from the interaction store,
 * through the hit resolver this registers at overlay priority.
 */
export default function OverlayLayer<K extends string, T>({
	config,
	kind,
	items,
	label,
	clusterPx,
	shouldDimOnHover = false,
	hitTolerancePx = DEFAULT_HIT_TOLERANCE_PX,
}: OverlayLayerProps<K, T>): JSX.Element | null {
	const { getPlotInstance } = usePlotContext();
	const [plot, setPlot] = useState<uPlot | null>(null);
	// Bumped when the plot's geometry changes, so positions follow a zoom or a resize.
	const [version, relayout] = useReducer((n: number) => n + 1, 0);
	const sizesRef = useRef(
		new Map<string, Size & { text: string | undefined }>(),
	);
	const badgeRefs = useRef(new Map<string, HTMLSpanElement>());
	const areasRef = useRef<Array<OverlayHitArea & { group: DrawnGroup<T> }>>([]);

	useLayoutEffect((): (() => void) => {
		const removers = [
			config.addHook('init', (u): void => setPlot(u)),
			config.addHook('setScale', relayout),
			config.addHook('setSize', relayout),
			config.addHook('destroy', (): void => setPlot(null)),
		];
		setPlot(getPlotInstance());
		return (): void => removers.forEach((remove) => remove());
	}, [config, getPlotInstance]);

	const store = (plot && getInteractionStore(plot)) || IDLE_STORE;
	const hoveredKey = useStore(store, (state): string | null => {
		const hit = state.pinned?.hit ?? state.hit;
		return hit?.kind === kind ? hit.key : null;
	});

	// The crosshair would cut through the hovered badges.
	useEffect((): (() => void) | undefined => {
		if (!plot || hoveredKey === null) {
			return undefined;
		}
		const lines = plot.root.querySelectorAll<HTMLElement>(
			'.u-cursor-x, .u-cursor-y',
		);
		lines.forEach((line) => {
			line.style.visibility = 'hidden';
		});
		return (): void =>
			lines.forEach((line) => {
				line.style.visibility = '';
			});
	}, [plot, hoveredKey]);

	const groups = useMemo(
		() => (plot ? layoutGroups(plot, items, clusterPx) : []),
		// Positions move with the plot's scales and size, which `version` counts.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[plot, items, clusterPx, version],
	);

	const resolver = useMemo<HitResolver>(
		() => ({
			priority: HitPriority.Overlay,
			resolve: (_u, { left, top }): OverlayHit<K, T> | null => {
				const index = resolveOverlayHit(
					areasRef.current,
					left,
					top,
					hitTolerancePx,
				);
				if (index === null) {
					return null;
				}
				const { group } = areasRef.current[index];
				return {
					kind,
					key: getOverlayHitKey(kind, group.key),
					data: {
						members: group.members.map((item) => item.data),
						isCluster: group.isCluster,
					},
				};
			},
		}),
		// A new resolver per layout makes the store ask again, so marks that change
		// under a still cursor update its card.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[kind, hitTolerancePx, groups],
	);

	useLayoutEffect(
		(): (() => void) => config.addHitResolver(resolver),
		[config, resolver],
	);

	const registerBadge = useCallback(
		(key: string, element: HTMLSpanElement | null): void => {
			if (element) {
				badgeRefs.current.set(key, element);
			} else {
				badgeRefs.current.delete(key);
			}
		},
		[],
	);

	const texts = groups.map((group) =>
		label?.(group.members.map((item) => item.data)),
	);

	// A badge is measured once per text, so a relayout forces no layout.
	useLayoutEffect((): void => {
		let measured = false;
		// Cluster keys come and go with zoom and data; drop the ones no longer drawn.
		const drawn = new Set(groups.map(({ key }) => key));
		sizesRef.current.forEach((_, key) => {
			if (!drawn.has(key)) {
				sizesRef.current.delete(key);
			}
		});
		groups.forEach(({ key }, index) => {
			const text = texts[index];
			const cached = sizesRef.current.get(key);
			const element = badgeRefs.current.get(key);
			if (element && (!cached || cached.text !== text)) {
				const rect = element.getBoundingClientRect();
				sizesRef.current.set(key, {
					text,
					width: rect.width || FALLBACK_BADGE_SIZE_PX,
					height: rect.height || FALLBACK_BADGE_SIZE_PX,
				});
				measured = true;
			}
		});
		if (measured) {
			relayout();
		}
	});

	if (!plot) {
		return null;
	}

	const sizes = groups.map(
		({ key }) =>
			sizesRef.current.get(key) ?? {
				width: FALLBACK_BADGE_SIZE_PX,
				height: FALLBACK_BADGE_SIZE_PX,
			},
	);
	const rows = layoutBadgeRows(
		groups.map((group, index) => ({
			x: group.px - sizes[index].width / 2,
			width: sizes[index].width,
		})),
		BADGE_GAP_PX,
	);
	const plotHeight = plot.over.clientHeight;
	areasRef.current = groups.map((group, index) => {
		const { width, height } = sizes[index];
		const offset = rows[index] * (height + BADGE_GAP_PX);
		const left = group.px - width / 2;
		const right = group.px + width / 2;
		return {
			group,
			x: group.px,
			span: group.span,
			badges: [
				{ left, right, top: offset, bottom: offset + height },
				{
					left,
					right,
					top: plotHeight - offset - height,
					bottom: plotHeight - offset,
				},
			],
		};
	});

	return createPortal(
		<div
			className={Styles.layer}
			data-testid="overlay-layer"
			data-hovered={hoveredKey !== null}
		>
			{shouldDimOnHover && <div className={Styles.dim} />}
			{groups.map((group, index) => (
				<OverlayMark
					key={group.key}
					group={group}
					text={texts[index]}
					badgeOffsetPx={rows[index] * (sizes[index].height + BADGE_GAP_PX)}
					isHovered={hoveredKey === getOverlayHitKey(kind, group.key)}
					registerBadge={registerBadge}
				/>
			))}
		</div>,
		plot.over,
	);
}
