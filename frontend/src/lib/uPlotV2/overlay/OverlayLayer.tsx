import {
	type CSSProperties,
	useEffect,
	useLayoutEffect,
	useMemo,
	useReducer,
	useRef,
	useState,
} from 'react';
import { createPortal } from 'react-dom';
import cx from 'classnames';
import { useStore } from 'zustand';
import type uPlot from 'uplot';

import { usePlotContext } from '../context/PlotContext';
import { getInteractionStore } from '../interaction/registry';
import { createInteractionStore } from '../interaction/store';
import { type HitResolver, HitPriority } from '../interaction/types';
import Badge from './Badge';
import {
	BADGE_GAP_PX,
	DEFAULT_HIT_TOLERANCE_PX,
	DEFAULT_LINE_COLOR,
	FALLBACK_BADGE_SIZE_PX,
} from './constants';
import { layoutBadgeRows, resolveOverlayHit } from './geometry';
import { dashPattern, layoutGroups, shapeFill } from './layout';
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
	veil = false,
	hitTolerancePx = DEFAULT_HIT_TOLERANCE_PX,
}: OverlayLayerProps<K, T>): JSX.Element | null {
	const { getPlotInstance } = usePlotContext();
	const [plot, setPlot] = useState<uPlot | null>(null);
	// Bumped when the plot's geometry changes, so positions follow a zoom or a resize.
	const [version, relayout] = useReducer((n: number) => n + 1, 0);
	const sizesRef = useRef(new Map<string, Size>());
	const badgeRefs = useRef(new Map<string, HTMLSpanElement>());
	const areasRef = useRef<Array<OverlayHitArea & { group: DrawnGroup<T> }>>([]);
	// One hit test per cursor position: uPlot asks the focus distance once per
	// series, and the chart's hook and the tooltip ask again.
	const lastHitRef = useRef({
		valid: false,
		left: 0,
		top: 0,
		index: null as number | null,
	});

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
	useEffect((): void => {
		plot?.root
			.querySelectorAll<HTMLElement>('.u-cursor-x, .u-cursor-y')
			.forEach((line) => {
				line.style.visibility = hoveredKey === null ? '' : 'hidden';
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
			resolve: (_u, cursor): OverlayHit<K, T> | null => {
				const { left, top } = cursor;
				const last = lastHitRef.current;
				let index: number | null;
				if (last.valid && last.left === left && last.top === top) {
					({ index } = last);
				} else {
					index = resolveOverlayHit(areasRef.current, left, top, hitTolerancePx);
					last.valid = true;
					last.left = left;
					last.top = top;
					last.index = index;
				}
				if (index === null) {
					return null;
				}
				const { group } = areasRef.current[index];
				return {
					kind,
					key: `${kind}:${group.key}`,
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

	// A badge is measured once: its text never changes, so a relayout forces no layout.
	useLayoutEffect((): void => {
		let measured = false;
		// Cluster keys come and go with zoom and data; drop the ones no longer drawn.
		const drawn = new Set(groups.map(({ key }) => key));
		sizesRef.current.forEach((_, key) => {
			if (!drawn.has(key)) {
				sizesRef.current.delete(key);
			}
		});
		groups.forEach(({ key }) => {
			const element = badgeRefs.current.get(key);
			if (element && !sizesRef.current.has(key)) {
				const rect = element.getBoundingClientRect();
				sizesRef.current.set(key, {
					width: rect.width || FALLBACK_BADGE_SIZE_PX,
					height: rect.height || FALLBACK_BADGE_SIZE_PX,
				});
				measured = true;
			}
		});
		if (measured) {
			relayout();
		}
	}, [groups]);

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
	lastHitRef.current.valid = false;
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
			{veil && <div className={Styles.veil} />}
			{groups.map((group, index) => {
				const colors = group.members.map(
					(item) => item.color ?? DEFAULT_LINE_COLOR,
				);
				const dash = colors.length > 1 ? dashPattern(colors) : null;
				const offset = rows[index] * (sizes[index].height + BADGE_GAP_PX);
				const style = {
					left: group.span ? group.span[0] : group.px,
					width: group.span ? group.span[1] - group.span[0] : undefined,
					'--line-color': colors[0],
					'--shape-fill': shapeFill(colors, group.isCluster),
					'--dash-image': dash?.image,
					'--dash-period': dash && `${dash.period}px`,
					'--badge-offset': `${offset}px`,
				} as CSSProperties;
				const text = label?.(group.members.map((item) => item.data));
				const measure = (element: HTMLSpanElement | null): void => {
					if (element) {
						badgeRefs.current.set(group.key, element);
					} else {
						badgeRefs.current.delete(group.key);
					}
				};
				const groupKind =
					group.members.length > 1 && (group.isCluster ? 'cluster' : 'stack');
				return (
					<div
						key={group.key}
						className={cx(Styles.item, { [Styles.range]: group.span })}
						style={style}
						data-testid={group.span ? 'overlay-range' : 'overlay-point'}
						data-key={group.key}
						data-hovered={hoveredKey === `${kind}:${group.key}`}
						data-group={groupKind || undefined}
					>
						{group.span ? (
							<>
								<span className={cx(Styles.rule, Styles.ruleStart)} />
								<span className={cx(Styles.rule, Styles.ruleEnd)} />
							</>
						) : (
							<span className={Styles.rule} />
						)}
						<Badge
							position={Styles.badgeTop}
							text={text}
							count={group.members.length}
							measure={measure}
						/>
						<Badge
							position={Styles.badgeBottom}
							text={text}
							count={group.members.length}
						/>
					</div>
				);
			})}
		</div>,
		plot.over,
	);
}
