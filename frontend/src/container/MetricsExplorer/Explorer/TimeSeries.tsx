import { useEffect, useMemo } from 'react';
import { useQueries, useQueryClient } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { Color } from '@signozhq/design-tokens';
import { toast } from '@signozhq/ui/toast';
import { Button, Tooltip } from 'antd';
import { Button as SignozButton } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import {
	invalidateGetMetricMetadata,
	useUpdateMetricMetadata,
} from 'api/generated/services/metrics';
import { isAxiosError } from 'axios';
import classNames from 'classnames';
import QueryCancelledPlaceholder from 'components/QueryCancelledPlaceholder';
import YAxisUnitSelector from 'components/YAxisUnitSelector';
import { YAxisSource } from 'components/YAxisUnitSelector/types';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import { MAX_QUERY_RETRIES } from 'constants/reactQuery';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import ExplorerActions from 'container/ExplorerActions/ExplorerActions';
import { ExplorerActionsSource } from 'container/ExplorerActions/utils';
import TimeSeriesView from 'container/TimeSeriesView/TimeSeriesView';
import { convertDataValueToMs } from 'container/TimeSeriesView/utils';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { GetMetricQueryRange } from 'lib/dashboard/getQueryResults';
import { TriangleAlert } from '@signozhq/icons';
import { AppState } from 'store/reducers';
import { SuccessResponse } from 'types/api';
import APIError from 'types/api/error';
import { MetricRangePayloadProps } from 'types/api/metrics/getQueryRange';
import { DataSource } from 'types/common/queryBuilder';
import { GlobalReducer } from 'types/reducer/globalTime';

import EmptyMetricsSearch from './EmptyMetricsSearch';
import { TimeSeriesProps } from './types';
import {
	buildUpdateMetricYAxisUnitPayload,
	getChartMetricName,
	splitQueryIntoOneChartPerQuery,
} from './utils';

function TimeSeries({
	onFetchingStateChange,
	showOneChartPerQuery,
	setWarning,
	isMetricUnitsLoading,
	metricUnits,
	metricNames,
	handleOpenMetricDetails,
	yAxisUnit,
	setYAxisUnit,
	showYAxisUnitSelector,
	metrics,
	isCancelled = false,
	exportDefaultQuery,
}: TimeSeriesProps): JSX.Element {
	const { stagedQuery, currentQuery } = useQueryBuilder();

	const {
		selectedTime: globalSelectedTime,
		maxTime,
		minTime,
	} = useSelector<AppState, GlobalReducer>((state) => state.globalTime);
	const queryClient = useQueryClient();

	const isValidToConvertToMs = useMemo(() => {
		const isValid: boolean[] = [];

		currentQuery.builder.queryData.forEach(
			({ aggregateAttribute, aggregateOperator }) => {
				const isExistDurationNanoAttribute =
					aggregateAttribute?.key === 'durationNano' ||
					aggregateAttribute?.key === 'duration_nano';

				const isCountOperator =
					aggregateOperator === 'count' || aggregateOperator === 'count_distinct';

				isValid.push(!isCountOperator && isExistDurationNanoAttribute);
			},
		);

		return isValid.every(Boolean);
	}, [currentQuery]);

	const queryPayloads = useMemo(
		() =>
			showOneChartPerQuery
				? splitQueryIntoOneChartPerQuery(
						stagedQuery || initialQueriesMap[DataSource.METRICS],
						metricNames,
						metricUnits,
					)
				: [stagedQuery || initialQueriesMap[DataSource.METRICS]],
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[showOneChartPerQuery, stagedQuery, JSON.stringify(metricUnits)],
	);

	const queries = useQueries(
		queryPayloads.map((payload, index) => ({
			queryKey: [
				REACT_QUERY_KEY.GET_QUERY_RANGE,
				payload,
				globalSelectedTime,
				maxTime,
				minTime,
				index,
			],
			queryFn: ({
				signal,
			}: {
				signal?: AbortSignal;
			}): Promise<SuccessResponse<MetricRangePayloadProps>> =>
				GetMetricQueryRange(
					{
						query: payload,
						graphType: PANEL_TYPES.TIME_SERIES,
						selectedTime: 'GLOBAL_TIME',
						globalSelectedInterval: globalSelectedTime,
						params: {
							dataSource: DataSource.METRICS,
						},
					},
					undefined,
					signal,
				),
			enabled: !!payload,
			retry: (failureCount: number, error: unknown): boolean => {
				if (isAxiosError(error) && error.code === 'ERR_CANCELED') {
					return false;
				}

				let status: number | undefined;

				if (error instanceof APIError) {
					status = error.getHttpStatusCode();
				} else if (isAxiosError(error)) {
					status = error.response?.status;
				}

				if (status && status >= 400 && status < 500) {
					return false;
				}

				return failureCount < MAX_QUERY_RETRIES;
			},
		})),
	);

	const isFetching = queries.some((q) => q.isFetching);
	useEffect(() => {
		onFetchingStateChange?.(isFetching);
	}, [isFetching, onFetchingStateChange]);

	const data = useMemo(() => queries.map(({ data }) => data) ?? [], [queries]);

	const responseData = useMemo(
		() =>
			data.map((datapoint) =>
				isValidToConvertToMs ? convertDataValueToMs(datapoint) : datapoint,
			),
		[data, isValidToConvertToMs],
	);

	const changeLayoutForOneChartPerQuery = useMemo(
		() => showOneChartPerQuery && queries.length > 1,
		[showOneChartPerQuery, queries],
	);

	/** The metric a chart draws, or -1 for a formula's; disabled queries have no chart. */
	const getMetricIndex = (chartIndex: number): number => {
		if (!showOneChartPerQuery) {
			return chartIndex;
		}
		const { queryData, queryFormulas } = queryPayloads[chartIndex].builder;
		return queryFormulas.length > 0
			? -1
			: metricNames.indexOf(getChartMetricName(queryData[0]) ?? '');
	};

	const onUnitChangeHandler = (value: string | undefined): void => {
		setYAxisUnit(value);
	};

	// Show the save unit button if
	// 1. There is only one metric
	// 2. The metric has no saved unit
	// 3. The user has selected a unit
	const showSaveUnitButton = useMemo(
		() =>
			metricUnits.length === 1 &&
			Boolean(metrics[0]) &&
			!metricUnits[0] &&
			yAxisUnit,
		[metricUnits, metrics, yAxisUnit],
	);

	const { mutate: updateMetricMetadata, isLoading: isUpdatingMetricMetadata } =
		useUpdateMetricMetadata();

	const handleSaveUnit = (): void => {
		if (metrics[0] && yAxisUnit) {
			updateMetricMetadata(
				{
					data: buildUpdateMetricYAxisUnitPayload(
						metricNames[0],
						metrics[0],
						yAxisUnit,
					),
				},
				{
					onSuccess: () => {
						toast.success('Unit saved successfully');
						invalidateGetMetricMetadata(queryClient, {
							metricName: metricNames[0],
						});
					},
					onError: () => {
						toast.danger('Failed to save unit', { action: { label: 'Dismiss' } });
					},
				},
			);
		}
	};

	return (
		<>
			<div className="y-axis-unit-selector-container">
				{showYAxisUnitSelector && (
					<>
						<YAxisUnitSelector
							onChange={onUnitChangeHandler}
							value={yAxisUnit}
							source={YAxisSource.EXPLORER}
							data-testid="y-axis-unit-selector"
						/>
						{showSaveUnitButton && (
							<div className="save-unit-container">
								<Typography
									variant="paragraph"
									size="base"
									weight="regular"
									color="inherit"
									as="span"
									textOverflow="wrap"
								>
									Set the selected unit as the metric unit?
								</Typography>
								<Button
									type="primary"
									size="small"
									disabled={isUpdatingMetricMetadata}
									onClick={handleSaveUnit}
								>
									<Typography
										variant="paragraph"
										size="base"
										weight="regular"
										color="inherit"
										as="span"
										textOverflow="wrap"
									>
										Yes
									</Typography>
								</Button>
							</div>
						)}
					</>
				)}
			</div>
			<div
				className={classNames({
					'time-series-container': changeLayoutForOneChartPerQuery,
				})}
			>
				{metricNames.length === 0 && <EmptyMetricsSearch />}
				{isCancelled && metricNames.length > 0 && (
					<QueryCancelledPlaceholder subText='Click "Run Query" to load metrics.' />
				)}
				{!isCancelled &&
					metricNames.length > 0 &&
					responseData.map((datapoint, index) => {
						const metricIndex = getMetricIndex(index);
						const isQueryDataItem = metricIndex >= 0;
						const metricName = isQueryDataItem ? metricNames[metricIndex] : undefined;
						const metricUnit = isQueryDataItem ? metricUnits[metricIndex] : undefined;

						// Show the no unit warning if -
						// 1. The metric query is not loading
						// 2. The metric units are not loading
						// 3. There are more than one metric
						// 4. The current metric unit is empty
						// 5. Is a queryData item
						const isMetricUnitEmpty =
							isQueryDataItem &&
							!queries[index].isLoading &&
							!isMetricUnitsLoading &&
							metricUnits.length > 1 &&
							!metricUnit &&
							metricName;

						const currentYAxisUnit = yAxisUnit || metricUnit;
						const exportQuery = changeLayoutForOneChartPerQuery
							? queryPayloads[index]
							: exportDefaultQuery;

						return (
							<div
								className="time-series-view"
								// eslint-disable-next-line react/no-array-index-key
								key={index}
							>
								{isMetricUnitEmpty && metricName && (
									<Tooltip
										className="no-unit-warning"
										title={
											<Typography
												variant="paragraph"
												size="base"
												weight="regular"
												color="inherit"
												as="span"
												textOverflow="wrap"
											>
												No unit is set for this metric. You can assign one from the{' '}
												<SignozButton
													variant="link"
													color="primary"
													size="md"
													onClick={(): void => handleOpenMetricDetails(metricName)}
												>
													metric details
												</SignozButton>{' '}
												page.
											</Typography>
										}
									>
										<TriangleAlert
											size={16}
											color={Color.BG_AMBER_400}
											role="img"
											aria-label="no unit warning"
										/>
									</Tooltip>
								)}
								<TimeSeriesView
									isFilterApplied={false}
									isError={queries[index].isError}
									isLoading={queries[index].isLoading || isMetricUnitsLoading}
									data={datapoint}
									yAxisUnit={currentYAxisUnit}
									dataSource={DataSource.METRICS}
									error={queries[index].error as APIError}
									setWarning={setWarning}
									allowExport
									headerActions={
										<ExplorerActions
											query={stagedQuery ? exportQuery : null}
											sourcePage={ExplorerActionsSource.METRICS_EXPLORER}
											panelType={PANEL_TYPES.TIME_SERIES}
											isOneChartPerQuery={changeLayoutForOneChartPerQuery}
										/>
									}
								/>
							</div>
						);
					})}
			</div>
		</>
	);
}

export default TimeSeries;
