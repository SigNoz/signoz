import { useCallback } from 'react';
import ChartWrapper from 'lib/visualization/charts/ChartWrapper/ChartWrapper';
import { TooltipRenderArgs } from 'lib/uPlotV2/components/types';
import { StackMode } from 'lib/uPlotV2/config/types';
import SeriesTooltip from 'lib/visualization/tooltip/SeriesTooltip';

import { BarChartProps } from 'lib/visualization/charts/types';

export default function BarChart(props: BarChartProps): JSX.Element {
	const {
		children,
		customTooltip,
		config,
		data,
		stack = StackMode.None,
		tooltipActions,
		...rest
	} = props;

	// Written during render so it lands before UPlotChart's effect reads the config,
	// which derives the fill bands, percent axis unit and percent range from it.
	config.setStackMode(stack);

	const renderTooltip = useCallback(
		(args: TooltipRenderArgs): React.ReactNode =>
			customTooltip ? (
				customTooltip(args)
			) : (
				<SeriesTooltip
					{...args}
					timezone={rest.timezone}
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
			rest.timezone,
			rest.yAxisUnit,
			rest.decimalPrecision,
			rest.canPinTooltip,
			rest.tooltipHint,
		],
	);

	return (
		<ChartWrapper
			{...rest}
			config={config}
			data={data}
			customTooltip={renderTooltip}
		>
			{children}
		</ChartWrapper>
	);
}
