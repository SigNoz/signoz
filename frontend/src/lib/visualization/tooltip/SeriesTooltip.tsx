import { type ReactNode, useMemo, useRef } from 'react';
import type { Timezone } from 'components/CustomTimePicker/timezoneUtils';
import type { PrecisionOption } from 'lib/visualization/format/precision';
import type { TooltipRenderArgs } from 'lib/uPlotV2/components/types';
import { useTimezone } from 'providers/Timezone';

import { buildSeriesTooltip } from './buildSeriesTooltip';
import ChartTooltip from './ChartTooltip';
import { holdRowOrder, rowOrder } from './model';
import type { TooltipModel } from './types';
import type { SeriesValueFormatter } from './seriesRows';

export interface SeriesTooltipProps extends TooltipRenderArgs {
	timezone?: Timezone;
	yAxisUnit?: string;
	decimalPrecision?: PrecisionOption;
	showHeader?: boolean;
	dateFormat?: string;
	format?: SeriesValueFormatter;
	canPin?: boolean;
	/** What a click does, shown in the footer while unpinned. */
	hint?: string;
	/** Adjusts the built model before it is drawn. */
	adjust?: (model: TooltipModel) => TooltipModel;
	/** Rendered under the rows, live: a pinned tooltip's actions. */
	actions?: ReactNode;
}

/** The tooltip of the time series, bar and histogram charts. */
export default function SeriesTooltip({
	uPlotInstance,
	dataIndexes,
	seriesIndex,
	isPinned,
	selectSeries,
	viaSync,
	syncedSeriesIndexes,
	syncFilterMode,
	unstackedData,
	timezone,
	yAxisUnit,
	decimalPrecision,
	showHeader,
	dateFormat,
	format,
	canPin,
	hint,
	adjust,
	actions,
}: SeriesTooltipProps): JSX.Element {
	const { timezone: userTimezone } = useTimezone();
	const resolvedTimezone = timezone?.value ?? userTimezone.value;
	// uPlot mutates the same instance, so the cursor index is read as a dependency.
	const cursorIdx = uPlotInstance.cursor.idx;
	// The order the list had when it was pinned; released with the pin.
	const heldOrder = useRef<string[] | null>(null);

	const model = useMemo(() => {
		const built = buildSeriesTooltip({
			u: uPlotInstance,
			dataIndexes,
			activeSeriesIndex: seriesIndex,
			unstackedData,
			yAxisUnit,
			decimalPrecision,
			syncedSeriesIndexes: viaSync ? syncedSeriesIndexes : null,
			syncFilterMode,
			format,
			timezone: resolvedTimezone,
			showHeader,
			dateFormat,
			hint: isPinned ? undefined : hint,
		});
		const adjusted = adjust ? adjust(built) : built;
		if (!isPinned) {
			heldOrder.current = null;
			return adjusted;
		}
		heldOrder.current ??= rowOrder(adjusted);
		return holdRowOrder(adjusted, heldOrder.current);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		uPlotInstance,
		cursorIdx,
		dataIndexes,
		seriesIndex,
		unstackedData,
		yAxisUnit,
		decimalPrecision,
		viaSync,
		syncedSeriesIndexes,
		syncFilterMode,
		format,
		resolvedTimezone,
		showHeader,
		dateFormat,
		hint,
		isPinned,
		adjust,
	]);

	return (
		<ChartTooltip
			model={model}
			isPinned={isPinned}
			canPin={canPin}
			onRowClick={
				selectSeries
					? (row): void => {
							if (row.seriesIndex != null) {
								selectSeries(row.seriesIndex);
							}
						}
					: undefined
			}
			actions={actions}
		/>
	);
}
