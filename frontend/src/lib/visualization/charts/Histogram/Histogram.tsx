import { useCallback } from 'react';
import ChartWrapper from 'lib/visualization/charts/ChartWrapper/ChartWrapper';
import HistogramTooltip from 'lib/uPlotV2/components/Tooltip/HistogramTooltip';
import {
	HistogramTooltipProps,
	TooltipRenderArgs,
} from 'lib/uPlotV2/components/types';

import { HistogramChartProps } from 'lib/visualization/charts/types';

export default function Histogram(props: HistogramChartProps): JSX.Element {
	const {
		children,
		customTooltip,
		isQueriesMerged,
		pinnedTooltipElement,
		...rest
	} = props;

	const renderTooltip = useCallback(
		(props: TooltipRenderArgs): React.ReactNode => {
			if (customTooltip) {
				return customTooltip(props);
			}
			const tooltipProps: HistogramTooltipProps = {
				...props,
				id: rest.config.getId(),
				yAxisUnit: rest.yAxisUnit,
				decimalPrecision: rest.decimalPrecision,
				canPinTooltip: rest.canPinTooltip,
				renderTooltipFooter: rest.renderTooltipFooter,
				renderTooltipActions: rest.renderTooltipActions,
			};
			return <HistogramTooltip {...tooltipProps} />;
		},
		[
			customTooltip,
			rest.yAxisUnit,
			rest.decimalPrecision,
			rest.canPinTooltip,
			rest.renderTooltipFooter,
			rest.renderTooltipActions,
		],
	);

	return (
		<ChartWrapper
			showLegend={!isQueriesMerged}
			{...rest}
			customTooltip={renderTooltip}
			pinnedTooltipElement={pinnedTooltipElement}
		>
			{children}
		</ChartWrapper>
	);
}
