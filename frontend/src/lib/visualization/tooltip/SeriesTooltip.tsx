import { useMemo } from 'react';
import type { Timezone } from 'components/CustomTimePicker/timezoneUtils';
import type { PrecisionOption } from 'components/Graph/types';
import type { TooltipRenderArgs } from 'lib/uPlotV2/components/types';
import { useTimezone } from 'providers/Timezone';

import { buildSeriesTooltip } from './buildSeriesTooltip';
import ChartTooltip from './ChartTooltip';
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
	pinKey?: string;
	/** What a click does, shown in the footer while unpinned. */
	hint?: string;
	/** Adjusts the built model before it is drawn. */
	adjust?: (model: TooltipModel) => TooltipModel;
}

/** The tooltip of the time series, bar and histogram charts. */
export default function SeriesTooltip({
	uPlotInstance,
	dataIndexes,
	seriesIndex,
	isPinned,
	dismiss,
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
	pinKey,
	hint,
	adjust,
}: SeriesTooltipProps): JSX.Element {
	const { timezone: userTimezone } = useTimezone();
	const resolvedTimezone = timezone?.value ?? userTimezone.value;
	// uPlot mutates the same instance, so the cursor index is read as a dependency.
	const cursorIdx = uPlotInstance.cursor.idx;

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
		return adjust ? adjust(built) : built;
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
			pinKey={pinKey}
			onDismiss={dismiss}
		/>
	);
}
