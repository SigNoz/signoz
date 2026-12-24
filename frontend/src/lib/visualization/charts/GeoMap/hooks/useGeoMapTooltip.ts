import {
	type FC,
	type PointerEvent as ReactPointerEvent,
	type RefObject,
	useCallback,
	useMemo,
	useRef,
	useState,
} from 'react';
import { useTooltip, useTooltipInPortal } from '@visx/tooltip';
import type { TooltipInPortalProps } from '@visx/tooltip/lib/hooks/useTooltipInPortal';
import { useDismissPin } from 'lib/visualization/hooks/useDismissPin';

import type { GeoMapDatum, GeoMapPoint, GeoMapSelection } from '../types';

interface UseGeoMapTooltipArgs {
	mapAreaRef: RefObject<HTMLElement>;
	valueByCode: Map<string, GeoMapDatum>;
	/** The points drawn, by id; empty off the points layer. */
	pointById: Map<string, GeoMapPoint>;
	/** A click pins the tooltip, for actions docked under it. */
	pinsOnClick: boolean;
}

interface UseGeoMapTooltipReturn {
	/** The pinned or hovered place. */
	place?: GeoMapDatum;
	pinned: GeoMapSelection | null;
	left?: number;
	top?: number;
	handleHover: (code: string | null, clientX: number, clientY: number) => void;
	handleSelect: (code: string, clientX: number, clientY: number) => void;
	dismiss: () => void;
	/** The tooltip's `onPointerDownCapture`: a press inside it keeps the pin. */
	onPressInside: (event: ReactPointerEvent) => void;
	/** The element the tooltip is positioned against. */
	containerRef: (element: HTMLElement | null) => void;
	TooltipInPortal: FC<TooltipInPortalProps>;
}

/** The map's one tooltip: it follows the pointer until a click pins it on a place. */
export function useGeoMapTooltip({
	mapAreaRef,
	valueByCode,
	pointById,
	pinsOnClick,
}: UseGeoMapTooltipArgs): UseGeoMapTooltipReturn {
	const {
		tooltipOpen,
		tooltipLeft,
		tooltipTop,
		tooltipData,
		showTooltip,
		hideTooltip,
	} = useTooltip<string>();
	const { containerRef, TooltipInPortal } = useTooltipInPortal({
		scroll: true,
		detectBounds: true,
	});

	// A click pins the tooltip on its place; hover then leaves it alone. The pin holds
	// only while the data still has that place: a refresh can drop it, and points are
	// keyed by row position, so a reorder can put another place under its code.
	const [selection, setSelection] = useState<GeoMapSelection | null>(null);
	const pinned = useMemo(() => {
		if (!selection) {
			return null;
		}
		const { datum, point } = selection;
		const current = pointById.get(datum.code);
		const isSamePlace =
			valueByCode.get(datum.code)?.raw === datum.raw &&
			(!point ||
				(current?.lat === point.lat &&
					current.lon === point.lon &&
					current.label === point.label));
		return isSamePlace ? selection : null;
	}, [selection, valueByCode, pointById]);
	const pinnedRef = useRef(pinned);
	pinnedRef.current = pinned;

	const handleHover = useCallback(
		(code: string | null, clientX: number, clientY: number): void => {
			if (pinnedRef.current) {
				return;
			}
			setSelection(null);
			const rect = mapAreaRef.current?.getBoundingClientRect();
			if (!code || !rect || !valueByCode.has(code)) {
				hideTooltip();
				return;
			}
			showTooltip({
				tooltipData: code,
				tooltipLeft: clientX - rect.left,
				tooltipTop: clientY - rect.top,
			});
		},
		[mapAreaRef, valueByCode, showTooltip, hideTooltip],
	);

	const handleSelect = useCallback(
		(code: string, clientX: number, clientY: number): void => {
			const datum = valueByCode.get(code);
			const rect = mapAreaRef.current?.getBoundingClientRect();
			if (!datum || !rect || !pinsOnClick) {
				return;
			}
			showTooltip({
				tooltipData: code,
				tooltipLeft: clientX - rect.left,
				tooltipTop: clientY - rect.top,
			});
			setSelection({ datum, point: pointById.get(code) });
		},
		[mapAreaRef, valueByCode, pointById, pinsOnClick, showTooltip],
	);

	const dismiss = useCallback((): void => {
		setSelection(null);
		hideTooltip();
	}, [hideTooltip]);

	const onPressInside = useDismissPin(pinned !== null, dismiss, mapAreaRef);

	const isPinStale = selection !== null && !pinned;
	const place =
		tooltipOpen && tooltipData && !isPinStale
			? valueByCode.get(tooltipData)
			: undefined;

	return {
		place,
		pinned,
		left: tooltipLeft,
		top: tooltipTop,
		handleHover,
		handleSelect,
		dismiss,
		onPressInside,
		containerRef,
		TooltipInPortal,
	};
}
