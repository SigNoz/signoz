import { useRef } from 'react';
import { Spinner } from '@signozhq/ui/spinner';
import { Typography } from '@signozhq/ui/typography';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { useResizeObserver } from 'hooks/useDimensions';
import Heatmap from 'lib/visualization/charts/Heatmap/Heatmap';
import { useTimezone } from 'providers/Timezone';

import { DURATION_FIELD, DURATION_HEATMAP_ID } from './constants';
import { useDurationHeatmap } from './useDurationHeatmap';
import { useDurationHeatmapSelection } from './useDurationHeatmapSelection';

import styles from './DurationHeatmap.module.scss';

function DurationHeatmap(): JSX.Element {
	const graphRef = useRef<HTMLDivElement>(null);
	const { width, height } = useResizeObserver(graphRef);
	const isDarkMode = useIsDarkMode();
	const { timezone } = useTimezone();

	const {
		buckets,
		series,
		step,
		minTimeScale,
		maxTimeScale,
		isLoading,
		isError,
		emptyMessage,
	} = useDurationHeatmap();

	const { onBoxSelect } = useDurationHeatmapSelection({
		minTimeScale,
		maxTimeScale,
	});

	const hasGrid = buckets.length > 0 && series.length > 0;

	const hasState = isLoading || isError || !hasGrid;

	return (
		<div className={styles.container} data-testid={DURATION_HEATMAP_ID}>
			<div ref={graphRef} className={styles.chart}>
				{isLoading && (
					<div
						className={styles.state}
						data-testid="traces-duration-heatmap-loading"
					>
						<Spinner size={20} />
					</div>
				)}
				{!isLoading && (isError || !hasGrid) && (
					<div className={styles.state} data-testid="traces-duration-heatmap-empty">
						<Typography
							variant="paragraph"
							size="small"
							weight="regular"
							color="secondary"
							as="span"
							textOverflow="wrap"
						>
							{isError ? 'Could not load the duration heatmap.' : emptyMessage}
						</Typography>
					</div>
				)}
				{!hasState && width > 0 && height > 0 && (
					<Heatmap
						id={DURATION_HEATMAP_ID}
						buckets={buckets}
						series={series}
						step={step}
						yAxisUnit="ns"
						bucketLabel={`Traces · ${DURATION_FIELD}`}
						showLegend={false}
						timezone={timezone}
						isDarkMode={isDarkMode}
						width={width}
						height={height}
						minTimeScale={minTimeScale}
						maxTimeScale={maxTimeScale}
						onBoxSelect={onBoxSelect}
						data-testid="traces-duration-heatmap-chart"
					/>
				)}
			</div>
		</div>
	);
}

export default DurationHeatmap;
