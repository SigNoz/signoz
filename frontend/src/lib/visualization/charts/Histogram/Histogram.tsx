import { useCallback } from 'react';
import ChartWrapper from 'lib/visualization/charts/ChartWrapper/ChartWrapper';
import { TooltipRenderArgs } from 'lib/uPlotV2/components/types';
import SeriesTooltip from 'lib/visualization/tooltip/SeriesTooltip';

import { HistogramChartProps } from 'lib/visualization/charts/types';

export default function Histogram(props: HistogramChartProps): JSX.Element {
	const { children, customTooltip, isQueriesMerged, tooltipActions, ...rest } =
		props;

	const renderTooltip = useCallback(
		(args: TooltipRenderArgs): React.ReactNode =>
			customTooltip ? (
				customTooltip(args)
			) : (
				// No time axis, so no time header.
				<SeriesTooltip
					{...args}
					showHeader={false}
					yAxisUnit={rest.yAxisUnit}
					decimalPrecision={rest.decimalPrecision}
					canPin={rest.canPinTooltip}
					hint={rest.tooltipHint}
					actions={
						args.pinnedClick && tooltipActions
							? tooltipActions(args.pinnedClick, args.dismiss)
							: undefined
					}
				/>
			),
		[
			customTooltip,
			tooltipActions,
			rest.yAxisUnit,
			rest.decimalPrecision,
			rest.canPinTooltip,
			rest.tooltipHint,
		],
	);

	return (
		<ChartWrapper
			showLegend={!isQueriesMerged}
			{...rest}
			customTooltip={renderTooltip}
		>
			{children}
		</ChartWrapper>
	);
}
