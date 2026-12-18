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
import { Typography } from '@signozhq/ui/typography';
import { useStore } from 'zustand';
import type uPlot from 'uplot';

import { usePlotContext } from '../context/PlotContext';
import { getInteractionStore } from '../interaction/plugin';
import { createInteractionStore } from '../interaction/store';
import { type HitResolver, HitPriority } from '../interaction/types';
import {
	groupPoints,
	layoutBadgeRows,
	type PositionedPoint,
	resolveOverlayHit,
} from './geometry';
import {
	isOverlayRange,
	type OverlayHit,
	type OverlayHitArea,
	type OverlayItem,
	type OverlayLayerProps,
} from './types';

import Styles from './OverlayLayer.module.scss';

const DEFAULT_HIT_TOLERANCE_PX = 4;
const BADGE_GAP_PX = 2;
/** Before a badge has laid out (and in jsdom), in CSS px. */
const FALLBACK_BADGE_SIZE_PX = 16;
const DASH_PX = 3;
const DASH_GAP_PX = 3;
const DEFAULT_LINE_COLOR = 'var(--l2-foreground)';

/** Stands in while the plot has no interaction store, so nothing is ever hovered. */
const IDLE_STORE = createInteractionStore();

interface Size {
	width: number;
	height: number;
}

/** One drawn element: a point, a stack or cluster of points, or a range. */
interface DrawnGroup<T> {
	key: string;
	px: number;
	/** A range's extent on screen. */
	span?: [number, number];
	members: Array<OverlayItem<T>>;
	isCluster: boolean;
}

/** Dashes cycle through the member colours, one dash each. */
function dashPattern(colors: string[]): { image: string; period: number } {
	const unit = DASH_PX + DASH_GAP_PX;
	const stops = colors.map((color, index) => {
		const start = index * unit;
		return `${color} ${start}px ${start + DASH_PX}px, transparent ${start + DASH_PX}px ${start + unit}px`;
	});
	return {
		image: `linear-gradient(to bottom, ${stops.join(', ')})`,
		period: colors.length * unit,
	};
}

/** A cluster keeps every member colour as a ring segment; a stack blends them. */
function shapeFill(colors: string[], isCluster: boolean): string {
	if (colors.length === 1) {
		return colors[0];
	}
	if (!isCluster) {
		return `linear-gradient(45deg, ${colors.join(', ')})`;
	}
	const slice = 360 / colors.length;
	const stops = colors.map(
		(color, index) => `${color} ${index * slice}deg ${(index + 1) * slice}deg`,
	);
	return `conic-gradient(from -45deg, ${stops.join(', ')})`;
}

/** Items inside the x window, points stacked and clustered, in screen order. */
function layoutGroups<T>(
	u: uPlot,
	items: OverlayItem<T>[],
	clusterPx: number | undefined,
): DrawnGroup<T>[] {
	const { min = -Infinity, max = Infinity } = u.scales.x;
	const toPx = (value: number): number => u.valToPos(value, 'x');
	const points: PositionedPoint<OverlayItem<T>>[] = [];
	const ranges: DrawnGroup<T>[] = [];
	items.forEach((item) => {
		if (isOverlayRange(item)) {
			if (item.to >= min && item.from <= max) {
				const span: [number, number] = [
					toPx(Math.max(item.from, min)),
					toPx(Math.min(item.to, max)),
				];
				ranges.push({
					key: item.key,
					px: (span[0] + span[1]) / 2,
					span,
					members: [item],
					isCluster: false,
				});
			}
		} else if (item.at >= min && item.at <= max) {
			points.push({
				key: item.key,
				value: item.at,
				px: toPx(item.at),
				data: item,
			});
		}
	});
	points.sort((a, b) => a.value - b.value);
	const groups = groupPoints(points, clusterPx).map((group): DrawnGroup<T> => ({
		key: group.key,
		px: group.px,
		members: group.points.map((point) => point.data),
		isCluster: group.isCluster,
	}));
	return [...groups, ...ranges];
}

function Badge({
	position,
	text,
	count,
	measure,
}: {
	position: string;
	text: string | undefined;
	count: number;
	measure?: (element: HTMLSpanElement | null) => void;
}): JSX.Element {
	return (
		<span
			ref={measure}
			className={cx(Styles.badge, text ? Styles.pill : Styles.diamond, position)}
			data-testid="overlay-badge"
		>
			{text ? (
				<Typography
					variant="code"
					size="small"
					weight="medium"
					color="inherit"
					as="span"
					textOverflow="visible"
				>
					{text}
				</Typography>
			) : (
				<>
					<span className={Styles.shape} />
					{count > 1 && (
						<span className={Styles.count}>
							<Typography
								variant="code"
								size="small"
								weight="medium"
								color="inherit"
								as="span"
								textOverflow="visible"
							>
								{count}
							</Typography>
						</span>
					)}
				</>
			)}
		</span>
	);
}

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
	const lastHitRef = useRef<{
		left: number;
		top: number;
		index: number | null;
	} | null>(null);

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

	const resolver = useMemo<HitResolver>(
		() => ({
			priority: HitPriority.Overlay,
			resolve: (_u, cursor): OverlayHit<K, T> | null => {
				const { left, top } = cursor;
				const last = lastHitRef.current;
				const index =
					last && last.left === left && last.top === top
						? last.index
						: resolveOverlayHit(areasRef.current, left, top, hitTolerancePx);
				lastHitRef.current = { left, top, index };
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
		[kind, hitTolerancePx],
	);

	useLayoutEffect(
		(): (() => void) => config.addHitResolver(resolver),
		[config, resolver],
	);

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

	// A badge is measured once: its text never changes, so a relayout forces no layout.
	useLayoutEffect((): void => {
		let measured = false;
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
	lastHitRef.current = null;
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
