import { useCallback } from 'react';
import { Button } from '@signozhq/ui/button';
import RunQueryBtn from 'container/QueryBuilder/components/RunQueryBtn/RunQueryBtn';
import { Atom } from '@signozhq/icons';

import MetricFilters from './MetricFilters';
import MetricNameSearch from './MetricNameSearch';
import MetricSpaceAggregation from './MetricSpaceAggregation';
import MetricTimeAggregation from './MetricTimeAggregation';
import { QueryBuilderProps } from './types';

function QueryBuilder({
	currentMetricName,
	setCurrentMetricName,
	setAppliedMetricName,
	spaceAggregationLabels,
	currentMetricInspectionOptions,
	dispatchMetricInspectionOptions,
	inspectionStep,
	inspectMetricsTimeSeries,
	currentQuery,
	setCurrentQuery,
	isLoadingQueries,
	handleCancelQuery,
	onRunQuery,
}: QueryBuilderProps): JSX.Element {
	const applyInspectionOptions = useCallback(() => {
		onRunQuery?.();
		setAppliedMetricName(currentMetricName ?? '');
		dispatchMetricInspectionOptions({
			type: 'APPLY_METRIC_INSPECTION_OPTIONS',
		});
	}, [
		currentMetricName,
		setAppliedMetricName,
		dispatchMetricInspectionOptions,
		onRunQuery,
	]);

	return (
		<div className="inspect-metrics-query-builder">
			<div className="inspect-metrics-query-builder-header">
				<Button
					variant="outlined"
					color="secondary"
					size="md"
					prefix={<Atom size={14} />}
					disabled
					disabledTooltip={undefined}
				>
					Query Builder
				</Button>
				<RunQueryBtn
					onStageRunQuery={applyInspectionOptions}
					handleCancelQuery={handleCancelQuery}
					isLoadingQueries={isLoadingQueries}
					testId="inspect-run-query"
				/>
			</div>
			<div className="inspect-metrics-query-builder-content">
				<MetricNameSearch
					currentMetricName={currentMetricName}
					setCurrentMetricName={setCurrentMetricName}
				/>
				<MetricFilters
					dispatchMetricInspectionOptions={dispatchMetricInspectionOptions}
					currentQuery={currentQuery}
					setCurrentQuery={setCurrentQuery}
				/>
				<MetricTimeAggregation
					inspectionStep={inspectionStep}
					currentMetricInspectionOptions={currentMetricInspectionOptions}
					dispatchMetricInspectionOptions={dispatchMetricInspectionOptions}
					inspectMetricsTimeSeries={inspectMetricsTimeSeries}
				/>
				<MetricSpaceAggregation
					inspectionStep={inspectionStep}
					spaceAggregationLabels={spaceAggregationLabels}
					currentMetricInspectionOptions={currentMetricInspectionOptions}
					dispatchMetricInspectionOptions={dispatchMetricInspectionOptions}
				/>
			</div>
		</div>
	);
}

export default QueryBuilder;
