import { Input } from '@signozhq/ui/input';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { Typography } from '@signozhq/ui/typography';
import classNames from 'classnames';

import { TIME_AGGREGATION_OPTIONS } from './constants';
import {
	InspectionStep,
	MetricTimeAggregationProps,
	TimeAggregationOptions,
} from './types';
import { getDefaultTimeAggregationInterval } from './utils';

function MetricTimeAggregation({
	currentMetricInspectionOptions,
	dispatchMetricInspectionOptions,
	inspectionStep,
	inspectMetricsTimeSeries,
}: MetricTimeAggregationProps): JSX.Element {
	return (
		<div
			data-testid="metric-time-aggregation"
			className="metric-time-aggregation"
		>
			<div
				className={classNames('metric-time-aggregation-header', {
					'selected-step': inspectionStep === InspectionStep.TIME_AGGREGATION,
				})}
			>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					AGGREGATE BY TIME
				</Typography>
			</div>
			<div className="metric-time-aggregation-content">
				<div className="inspect-metrics-input-group">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						Align with
					</Typography>
					<div className="metric-time-aggregation-select">
						<Select
							value={currentMetricInspectionOptions.timeAggregationOption ?? ''}
							onChange={(value): void => {
								const option = Object.values(TimeAggregationOptions).find(
									(item) => item === value,
								);
								if (!option) {
									return;
								}
								dispatchMetricInspectionOptions({
									type: 'SET_TIME_AGGREGATION_OPTION',
									payload: option,
								});
								// set the time aggregation interval to the default value if it is not set
								if (!currentMetricInspectionOptions.timeAggregationInterval) {
									dispatchMetricInspectionOptions({
										type: 'SET_TIME_AGGREGATION_INTERVAL',
										payload: getDefaultTimeAggregationInterval(
											inspectMetricsTimeSeries[0],
										),
									});
								}
							}}
							width="100%"
							placeholder="Select option"
							items={Object.entries(TIME_AGGREGATION_OPTIONS).map(([key, value]) => ({
								type: SelectItemKind.Item,
								value: key,
								label: value,
							}))}
						/>
					</div>
				</div>
				<div className="inspect-metrics-input-group">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						aggregated every
					</Typography>
					<Input
						type="number"
						value={currentMetricInspectionOptions.timeAggregationInterval ?? ''}
						placeholder="Select interval..."
						suffix="seconds"
						onChange={(e): void => {
							dispatchMetricInspectionOptions({
								type: 'SET_TIME_AGGREGATION_INTERVAL',
								payload: parseInt(e.target.value, 10),
							});
						}}
						onWheel={(e): void => (e.target as HTMLInputElement).blur()}
					/>
				</div>
			</div>
		</div>
	);
}

export default MetricTimeAggregation;
