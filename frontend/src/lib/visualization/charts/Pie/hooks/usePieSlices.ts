import { useMemo } from 'react';
import { LegendItem } from 'lib/uPlotV2/config/types';
import { PieChartProps, PieSlice } from 'lib/visualization/charts/types';
import { groupPieSlices } from 'lib/visualization/charts/Pie/utils/groupPieSlices';
import { useLegendVisibility } from 'lib/visualization/hooks/useLegendVisibility';

type LegendVisibility = ReturnType<typeof useLegendVisibility>;

interface UsePieSlicesResult extends Pick<
	LegendVisibility,
	'focusedSeriesIndex' | 'setFocusedKey' | 'onLegendAction'
> {
	labels: string[];
	legendItems: LegendItem[];
	/** The drawn slices, Other included. */
	visibleData: PieSlice[];
	/** The arc colour of the series focused in the legend. */
	focusedColor: string | null;
}

/** The slices the donut draws and the legend that hides and focuses them. */
export function usePieSlices({
	data,
	isDarkMode,
	id,
}: Pick<PieChartProps, 'data' | 'isDarkMode' | 'id'>): UsePieSlicesResult {
	const labels = useMemo(() => data.map((slice) => slice.label), [data]);

	const { hiddenKeys, focusedSeriesIndex, setFocusedKey, onLegendAction } =
		useLegendVisibility({ keys: labels, id });

	const legendItems = useMemo<LegendItem[]>(
		() =>
			data.map((slice, index) => ({
				seriesIndex: index,
				label: slice.label,
				color: slice.color,
				show: !hiddenKeys.has(slice.label),
			})),
		[data, hiddenKeys],
	);

	// Hidden slices drop out before grouping, so Other and the centre total recompute.
	const visibleData = useMemo(
		() =>
			groupPieSlices(
				data.filter((slice) => !hiddenKeys.has(slice.label)),
				isDarkMode,
			),
		[data, hiddenKeys, isDarkMode],
	);

	// A series folded into Other highlights the Other arc.
	const drawnColorByLabel = useMemo(
		() =>
			new Map(
				visibleData.flatMap((slice) =>
					(slice.groupedMembers ?? [slice]).map((entry): [string, string] => [
						entry.label,
						slice.color,
					]),
				),
			),
		[visibleData],
	);

	return {
		labels,
		legendItems,
		visibleData,
		focusedSeriesIndex,
		focusedColor:
			focusedSeriesIndex !== null
				? (drawnColorByLabel.get(labels[focusedSeriesIndex]) ?? null)
				: null,
		setFocusedKey,
		onLegendAction,
	};
}
