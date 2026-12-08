import { useEffect, useMemo, useState } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { useAppLocation } from 'lib/router/useAppLocation';
import YAxisUnitSelector from 'components/YAxisUnitSelector';
import { YAxisSource } from 'components/YAxisUnitSelector/types';
import { QueryParams } from 'constants/query';
import { useCreateAlertState } from 'container/CreateAlert/context';
import ChartPreviewComponent from 'container/FormAlertRules/ChartPreview';
import PlotTag from 'components/PlotTag/PlotTag';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import useGetYAxisUnit from 'hooks/useGetYAxisUnit';
import { isBuilderQueryType } from 'lib/query/builderSlot';
import { AppState } from 'store/reducers';
import { AlertTypes } from 'types/api/alerts/alertTypes';
import { AlertDef } from 'types/api/alerts/def';
import { EQueryType } from 'types/common/dashboard';
import { GlobalReducer } from 'types/reducer/globalTime';

import PanelTypeToggle from '../PanelTypeToggle/PanelTypeToggle';
import { usePanelTypeChange } from '../usePanelTypeChange';

export interface ChartPreviewProps {
	alertDef: AlertDef;
	source?: YAxisSource;
	isCancelled?: boolean;
	onFetchingStateChange?: (isFetching: boolean) => void;
}

function ChartPreview({
	alertDef,
	source,
	isCancelled = false,
	onFetchingStateChange,
}: ChartPreviewProps): JSX.Element {
	const { currentQuery, stagedQuery } = useQueryBuilder();
	const { alertType, thresholdState, alertState, setAlertState, isEditMode } =
		useCreateAlertState();
	const { panelType } = alertState;
	const handlePanelTypeChange = usePanelTypeChange();
	const { selectedTime: globalSelectedInterval } = useSelector<
		AppState,
		GlobalReducer
	>((state) => state.globalTime);
	const [, setQueryStatus] = useState<string>('');

	const yAxisUnit = alertState.yAxisUnit || '';

	const location = useAppLocation();
	const yAxisUnitFromURL = new URLSearchParams(location.search).get(
		QueryParams.yAxisUnit,
	);

	// Only update automatically when creating a new metrics-based alert rule.
	// Skip when yAxisUnit was explicitly provided via URL (e.g. from ingestion settings).
	const shouldUpdateYAxisUnit = useMemo(() => {
		if (source === YAxisSource.DASHBOARDS) {
			return false;
		}
		if (yAxisUnitFromURL) {
			return false;
		}
		return !isEditMode && alertType === AlertTypes.METRICS_BASED_ALERT;
	}, [isEditMode, alertType, source, yAxisUnitFromURL]);

	const selectedQueryName = thresholdState.selectedQuery;
	const { yAxisUnit: initialYAxisUnit, isLoading } =
		useGetYAxisUnit(selectedQueryName);

	// Every time a new metric is selected, set the y-axis unit to its unit value if present
	// Only for metrics-based alerts in create mode
	useEffect(() => {
		if (shouldUpdateYAxisUnit) {
			setAlertState({ type: 'SET_Y_AXIS_UNIT', payload: initialYAxisUnit });
		}
	}, [initialYAxisUnit, setAlertState, shouldUpdateYAxisUnit]);

	const headline = (
		<div className="chart-preview-headline">
			<PlotTag queryType={currentQuery.queryType} panelType={panelType} />
			<PanelTypeToggle value={panelType} onChange={handlePanelTypeChange} />
			<YAxisUnitSelector
				value={yAxisUnit}
				initialValue={initialYAxisUnit}
				onChange={(value): void => {
					setAlertState({ type: 'SET_Y_AXIS_UNIT', payload: value });
				}}
				source={YAxisSource.ALERTS}
				loading={isLoading}
			/>
		</div>
	);

	const renderQBChartPreview = (): JSX.Element => (
		<ChartPreviewComponent
			headline={headline}
			query={stagedQuery}
			selectedInterval={globalSelectedInterval}
			alertDef={alertDef}
			yAxisUnit={yAxisUnit || ''}
			graphType={panelType}
			setQueryStatus={setQueryStatus}
			additionalThresholds={thresholdState.thresholds}
			isCancelled={isCancelled}
			onFetchingStateChange={onFetchingStateChange}
		/>
	);

	const renderPromAndChQueryChartPreview = (): JSX.Element => (
		<ChartPreviewComponent
			headline={headline}
			query={stagedQuery}
			alertDef={alertDef}
			selectedInterval={globalSelectedInterval}
			yAxisUnit={yAxisUnit || ''}
			graphType={panelType}
			setQueryStatus={setQueryStatus}
			additionalThresholds={thresholdState.thresholds}
			isCancelled={isCancelled}
			onFetchingStateChange={onFetchingStateChange}
		/>
	);

	return (
		<div className="chart-preview-container">
			{isBuilderQueryType(currentQuery.queryType) && renderQBChartPreview()}
			{currentQuery.queryType === EQueryType.PROM &&
				renderPromAndChQueryChartPreview()}
			{currentQuery.queryType === EQueryType.CLICKHOUSE &&
				renderPromAndChQueryChartPreview()}
		</div>
	);
}

export default ChartPreview;
