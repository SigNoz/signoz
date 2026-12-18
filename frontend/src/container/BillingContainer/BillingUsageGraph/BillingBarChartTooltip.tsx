import { useCallback } from 'react';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { getToolTipValue } from 'lib/visualization/format/yAxisConfig';
import { TooltipRenderArgs } from 'lib/uPlotV2/components/types';
import SeriesTooltip from 'lib/visualization/tooltip/SeriesTooltip';
import type { SeriesValueFormatter } from 'lib/visualization/tooltip/seriesRows';
import { MetricRangePayloadProps } from 'types/api/metrics/getQueryRange';

interface BillingBarChartTooltipProps extends TooltipRenderArgs {
	billingApiResponse: MetricRangePayloadProps;
}

const CURRENCY_SYMBOL = '$';

/** Each series' cost, and the quantity it was billed for when the API has it. */
export function BillingBarChartTooltip({
	billingApiResponse,
	...args
}: BillingBarChartTooltipProps): JSX.Element {
	const { uPlotInstance } = args;
	const format = useCallback<SeriesValueFormatter>(
		(value, seriesIndex, dataIndex) => {
			const cost = `${CURRENCY_SYMBOL}${getToolTipValue(value, '')}`;
			const label = uPlotInstance.series[seriesIndex]?.label;
			const match = billingApiResponse.data.result.find(
				(r) => (r.legend || r.queryName) === label,
			);
			const quantity = match?.quantity?.[dataIndex];
			return quantity == null
				? cost
				: `${cost} - ${getToolTipValue(quantity)} ${match?.unit ?? ''}`;
		},
		[uPlotInstance, billingApiResponse],
	);

	return (
		<SeriesTooltip
			{...args}
			format={format}
			dateFormat={DATE_TIME_FORMATS.MONTH_DATE}
		/>
	);
}
