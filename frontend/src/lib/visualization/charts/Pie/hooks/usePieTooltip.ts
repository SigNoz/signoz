import {
	useCallback,
	useEffect,
	useMemo,
	useState,
	type MouseEvent as ReactMouseEvent,
	type RefObject,
} from 'react';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { isHit } from 'lib/uPlotV2/interaction/isHit';
import { createInteractionStore } from 'lib/uPlotV2/interaction/store';
import { PieChartProps, PieSlice } from 'lib/visualization/charts/types';
import {
	PieHitKind,
	type PieSliceHit,
	PieTooltipData,
} from 'lib/visualization/charts/Pie/types';
import type { TooltipRow } from 'lib/visualization/tooltip/types';
import {
	getSliceDisplayLabel,
	getSliceHitKey,
} from 'lib/visualization/charts/Pie/utils/slices';

// Keeps the cursor off the tooltip so it never steals the hover.
const TOOLTIP_CURSOR_OFFSET = 12;

interface UsePieTooltipArgs {
	/** The drawn slices, Other included. */
	slices: PieSlice[];
	/** The chart's root: a click on its own arcs resolves the pin, one anywhere else unpins. */
	chartRef: RefObject<HTMLElement>;
	formatValue: (value: number) => string;
	setFocusedKey: (key: string | null) => void;
	onSliceClick: PieChartProps['onSliceClick'];
	/** Every slice click pins, for actions docked under the tooltip. */
	pinsOnClick: boolean;
}

interface UsePieTooltipResult {
	tooltipOpen: boolean;
	tooltipTop?: number;
	tooltipLeft?: number;
	tooltipData?: PieTooltipData;
	isPinned: boolean;
	pinnedSlice: PieSlice | null;
	unpin: () => void;
	handleSliceHover: (
		slice: PieSlice,
		event: ReactMouseEvent<SVGGElement>,
	) => void;
	handleSliceLeave: () => void;
	handleSliceClick: (
		slice: PieSlice,
		event: ReactMouseEvent<SVGGElement>,
	) => void;
	handleMemberClick: (row: TooltipRow<PieSlice>, event: ReactMouseEvent) => void;
}

/**
 * The Pie tooltip on the charts' interaction store: the hovered arc is the hit, the
 * cursor is the pointer over the svg. A grouped slice's click pins it so its members
 * can be drilled into, and so does any click when actions dock under the tooltip;
 * Esc or a click outside unpins.
 */
export function usePieTooltip({
	slices,
	chartRef,
	formatValue,
	setFocusedKey,
	onSliceClick,
	pinsOnClick,
}: UsePieTooltipArgs): UsePieTooltipResult {
	const [store] = useState(createInteractionStore);
	const { hit, cursor, isPinned } = useStore(
		store,
		useShallow((s) => ({
			hit: s.pinned?.hit ?? s.hit,
			cursor: s.pinned?.cursor ?? s.cursor,
			isPinned: s.pinned != null,
		})),
	);
	const pinnedSlice =
		isPinned && isHit<PieSliceHit>(hit, PieHitKind.Slice) ? hit.data : null;

	const unpin = useCallback((): void => {
		store.setState({ pinned: null, cursor: null, hit: null });
		setFocusedKey(null);
	}, [store, setFocusedKey]);

	// New data replaces the pinned slice, whose members may no longer be drawn.
	useEffect(() => {
		if (pinnedSlice && !slices.includes(pinnedSlice)) {
			unpin();
		}
	}, [slices, pinnedSlice, unpin]);

	useEffect(() => {
		if (!isPinned) {
			return undefined;
		}
		const onPointerDown = (event: PointerEvent): void => {
			const target = event.target as Element | null;
			// This chart's arc clicks resolve the pin themselves (see handleSliceClick).
			const isOwnArc =
				!!target?.closest('[data-pie-arc]') && !!chartRef.current?.contains(target);
			if (isOwnArc || target?.closest('[data-pie-tooltip]')) {
				return;
			}
			unpin();
		};
		const onKeyDown = (event: KeyboardEvent): void => {
			if (event.key === 'Escape') {
				unpin();
			}
		};
		document.addEventListener('pointerdown', onPointerDown);
		document.addEventListener('keydown', onKeyDown);
		return (): void => {
			document.removeEventListener('pointerdown', onPointerDown);
			document.removeEventListener('keydown', onKeyDown);
		};
	}, [isPinned, unpin, chartRef]);

	// Built once per data change, not on every mouse move. Keyed like the hit, so a
	// hit kept across a refresh still finds the refreshed slice.
	const tooltipDataByKey = useMemo(
		() =>
			new Map<string, PieTooltipData>(
				slices.map((slice) => [
					getSliceHitKey(slice),
					{
						slice: {
							id: 'slice',
							label: getSliceDisplayLabel(slice),
							value: formatValue(slice.value),
							color: slice.color,
							active: true,
						},
						groupedMembers: slice.groupedMembers?.map((member, index) => ({
							id: `member-${index}`,
							label: member.label,
							value: formatValue(member.value),
							color: member.color,
							data: member,
						})),
					},
				]),
			),
		[slices, formatValue],
	);

	const setHover = useCallback(
		(slice: PieSlice, event: ReactMouseEvent<SVGGElement>): void => {
			const svgRect = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
			const previous = store.getState().hit;
			const key = getSliceHitKey(slice);
			store.setState({
				cursor: {
					left: event.clientX - (svgRect?.left ?? 0) + TOOLTIP_CURSOR_OFFSET,
					top: event.clientY - (svgRect?.top ?? 0) + TOOLTIP_CURSOR_OFFSET,
					idx: null,
					idxs: [],
					viaSync: false,
				},
				// The same hit while the slice is the same object; a refresh rebuilds
				// it, and a click must pin the slice now drawn.
				hit:
					previous?.key === key && previous.data === slice
						? previous
						: { kind: PieHitKind.Slice, key, data: slice },
			});
			setFocusedKey(slice.label);
		},
		[store, setFocusedKey],
	);

	const handleSliceHover = useCallback(
		(slice: PieSlice, event: ReactMouseEvent<SVGGElement>): void => {
			if (!store.getState().pinned) {
				setHover(slice, event);
			}
		},
		[store, setHover],
	);

	const handleSliceLeave = useCallback((): void => {
		if (store.getState().pinned) {
			return;
		}
		store.setState({ cursor: null, hit: null });
		setFocusedKey(null);
	}, [store, setFocusedKey]);

	const handleSliceClick = useCallback(
		(slice: PieSlice, event: ReactMouseEvent<SVGGElement>): void => {
			if (slice.groupedMembers || pinsOnClick) {
				if (pinnedSlice === slice) {
					unpin();
					return;
				}
				// Pins where the hover left the tooltip; a click on another arc while
				// pinned moves it there first.
				store.setState({ pinned: null });
				if (store.getState().hit?.data !== slice) {
					setHover(slice, event);
				}
				store.getState().pin();
				return;
			}
			if (pinnedSlice) {
				unpin();
			}
			onSliceClick?.(slice, { x: event.clientX, y: event.clientY });
		},
		[store, pinnedSlice, unpin, setHover, onSliceClick, pinsOnClick],
	);

	const handleMemberClick = useCallback(
		(row: TooltipRow<PieSlice>, event: ReactMouseEvent): void => {
			const member = pinnedSlice ? row.data : undefined;
			const tooltipRect = event.currentTarget
				.closest('[data-pie-tooltip]')
				?.getBoundingClientRect();
			unpin();
			if (member) {
				onSliceClick?.(member, {
					x: tooltipRect?.left ?? event.clientX,
					y: tooltipRect?.top ?? event.clientY,
				});
			}
		},
		[pinnedSlice, unpin, onSliceClick],
	);

	return {
		tooltipOpen: hit != null,
		tooltipTop: cursor?.top,
		tooltipLeft: cursor?.left,
		tooltipData: hit ? tooltipDataByKey.get(hit.key) : undefined,
		isPinned,
		pinnedSlice,
		unpin,
		handleSliceHover,
		handleSliceLeave,
		handleSliceClick,
		handleMemberClick,
	};
}
