import { useRef } from 'react';
import { CHART_HEIGHT } from 'hooks/TracesFunnels/funnelGraph/constants';
import { useResizeObserver } from 'hooks/useDimensions';
import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import { LegendPosition } from 'lib/uPlotV2/components/types';
import ChartWrapper from 'lib/visualization/charts/ChartWrapper/ChartWrapper';
import uPlot from 'uplot';

interface FunnelGraphChartProps {
	config: UPlotConfigBuilder;
	data: uPlot.AlignedData;
	plotRef: (plot: uPlot | null) => void;
}

function FunnelGraphChart({
	config,
	data,
	plotRef,
}: FunnelGraphChartProps): JSX.Element {
	const containerRef = useRef<HTMLDivElement>(null);
	const { width } = useResizeObserver(containerRef);

	return (
		<div
			className="funnel-graph__chart-container"
			data-testid="funnel-graph-chart"
			ref={containerRef}
		>
			{/* UPlotChart never creates a plot that first mounted at width 0 */}
			{width > 0 && (
				<ChartWrapper
					config={config}
					data={data}
					width={width}
					height={CHART_HEIGHT}
					plotRef={plotRef}
					legendConfig={{ position: LegendPosition.BOTTOM }}
					showLegend={false}
					showTooltip={false}
				/>
			)}
		</div>
	);
}

export default FunnelGraphChart;
