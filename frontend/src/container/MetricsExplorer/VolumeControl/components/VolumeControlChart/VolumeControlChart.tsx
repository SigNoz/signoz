import { Color } from '@signozhq/design-tokens';
import { Typography } from '@signozhq/ui/typography';
import { Spinner } from '@signozhq/ui/spinner';
import { useGetMetricReductionRuleTimeseries } from 'api/generated/services/metrics';
import { PANEL_TYPES } from 'constants/queryBuilder';
import BarChart from 'lib/visualization/charts/BarChart/BarChart';
import { buildBaseConfig } from 'lib/visualization/panels/utils/baseConfigBuilder';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { useResizeObserver } from 'hooks/useDimensions';
import { LegendPosition } from 'lib/uPlotV2/components/types';
import { DrawStyle } from 'lib/uPlotV2/config/types';
import { getUPlotChartData } from 'lib/uPlotLib/utils/getUplotChartData';
import { useTimezone } from 'providers/Timezone';
import { useMemo, useRef } from 'react';

import { buildVolumeChartPayload } from '../../chartUtils';
import styles from './VolumeControlChart.module.scss';

const COLOR_MAPPING: Record<string, string> = {
	Ingested: Color.BG_ROBIN_500,
	Retained: Color.BG_FOREST_500,
};

interface VolumeControlChartProps {
	enabled: boolean;
}

function VolumeControlChart({ enabled }: VolumeControlChartProps): JSX.Element {
	const { data, isLoading, isError } = useGetMetricReductionRuleTimeseries({
		query: { enabled },
	});

	const isDarkMode = useIsDarkMode();
	const { timezone } = useTimezone();
	const graphRef = useRef<HTMLDivElement>(null);
	const dimensions = useResizeObserver(graphRef);

	const payload = useMemo(
		() => buildVolumeChartPayload(data?.data).payload,
		[data],
	);
	const chartData = useMemo(() => getUPlotChartData(payload), [payload]);

	const config = useMemo(() => {
		const timestamps = (chartData[0] as number[]) ?? [];
		const builder = buildBaseConfig({
			id: 'metric-volume-control',
			isDarkMode,
			apiResponse: payload,
			timezone,
			panelType: PANEL_TYPES.BAR,
			yAxisUnit: 'short',
			onDragSelect: (): void => {},
			minTimeScale: timestamps[0],
			maxTimeScale: timestamps[timestamps.length - 1],
		});
		(payload.data.result ?? []).forEach((series) => {
			builder.addSeries({
				scaleKey: 'y',
				drawStyle: DrawStyle.Bar,
				label: series.legend ?? series.queryName,
				colorMapping: COLOR_MAPPING,
				isDarkMode,
			});
		});
		return builder;
	}, [payload, chartData, isDarkMode, timezone]);

	return (
		<div className={styles.chart} data-testid="volume-control-chart">
			<div className={styles.chartHeader}>
				<Typography
					variant="uppercase"
					size="small"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					Sample volume · ingested vs retained
				</Typography>
				<Typography
					variant="paragraph"
					size="small"
					weight="regular"
					color="secondary"
					as="span"
					textOverflow="wrap"
				>
					Last 6 hours
				</Typography>
			</div>
			<div className={styles.chartBody} ref={graphRef}>
				{isLoading && (
					<div
						className={styles.chartStatus}
						data-testid="volume-control-chart-loading"
					>
						<output aria-label="Loading">
							<Spinner size={14} />
						</output>
					</div>
				)}
				{!isLoading && isError && (
					<div
						className={styles.chartStatus}
						data-testid="volume-control-chart-error"
					>
						<Typography
							variant="paragraph"
							size="small"
							weight="regular"
							color="danger"
							as="span"
							textOverflow="wrap"
						>
							Failed to load chart
						</Typography>
					</div>
				)}
				{!isLoading && !isError && dimensions.width > 0 && (
					<BarChart
						config={config}
						data={chartData}
						width={dimensions.width}
						height={dimensions.height}
						yAxisUnit="short"
						timezone={timezone}
						legendConfig={{ position: LegendPosition.BOTTOM }}
					/>
				)}
			</div>
		</div>
	);
}

export default VolumeControlChart;
