import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Row from 'periscope/components/Row/Row';
import { Card } from 'antd';
// eslint-disable-next-line no-restricted-imports
import { useDispatch } from 'react-redux';
import { useAppLocation } from 'lib/router/useAppLocation';
import { useAppParams } from 'lib/router/useAppParams';
import Col from 'periscope/components/Col/Col';
import logEvent from 'api/common/logEvent';
import { QueryParams } from 'constants/query';
import { PANEL_TYPES } from 'constants/queryBuilder';
import Graph from 'container/WidgetCard/Card';
import {
	externalCallDuration,
	externalCallDurationByAddress,
	externalCallErrorPercent,
	externalCallRpsByAddress,
} from 'container/MetricsApplication/MetricsPageQueries/ExternalQueries';
import useResourceAttribute from 'hooks/useResourceAttribute';
import {
	convertRawQueriesToTraceSelectedTags,
	getResourceDeploymentKeys,
	resourceAttributesToTagFilterItems,
} from 'hooks/useResourceAttribute/utils';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import useUrlQuery from 'hooks/useUrlQuery';
import getStep from 'lib/getStep';
import { navigate } from 'lib/router/navigation';
import store from 'store';
import { UpdateTimeInterval } from 'store/actions';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';
import { EQueryType } from 'types/common/dashboard';
import { v4 as uuid } from 'uuid';

import {
	GraphTitle,
	legend,
	MENU_ITEMS,
	SERVICE_DETAIL_DRILLDOWN_ENABLED,
} from '../constant';
import { getWidgetQueryBuilder } from '../MetricsApplication.factory';
import styles from '../MetricsApplication.module.scss';
import GraphControlsPanel from './Overview/GraphControlsPanel/GraphControlsPanel';
import {
	handleNonInQueryRange,
	onViewAPIMonitoringPopupClick,
	onViewTracePopupClick,
	useGetAPMToTracesQueries,
	useGraphClickHandler,
} from './util';

function External(): JSX.Element {
	const [selectedTimeStamp, setSelectedTimeStamp] = useState<number>(0);
	const [selectedData, setSelectedData] = useState<any>(undefined);
	const { servicename: encodedServiceName } = useAppParams<'servicename'>();

	const servicename = decodeURIComponent(encodedServiceName || '');
	const { queries } = useResourceAttribute();

	const urlQuery = useUrlQuery();
	const { pathname } = useAppLocation();
	const dispatch = useDispatch();

	const onDragSelect = useCallback(
		(start: number, end: number) => {
			const startTimestamp = Math.trunc(start);
			const endTimestamp = Math.trunc(end);

			urlQuery.set(QueryParams.startTime, startTimestamp.toString());
			urlQuery.set(QueryParams.endTime, endTimestamp.toString());
			const generatedUrl = `${pathname}?${urlQuery.toString()}`;
			navigate(generatedUrl);

			if (startTimestamp !== endTimestamp) {
				dispatch(UpdateTimeInterval('custom', [startTimestamp, endTimestamp]));
			}
		},
		[dispatch, pathname, urlQuery],
	);

	const tagFilterItems = useMemo(
		() =>
			handleNonInQueryRange(resourceAttributesToTagFilterItems(queries)) || [],
		[queries],
	);

	const externalCallErrorWidget = useMemo(
		() =>
			getWidgetQueryBuilder({
				query: {
					queryType: EQueryType.QUERY_BUILDER,
					promql: [],
					builder: externalCallErrorPercent({
						servicename,
						legend: legend.address,
						tagFilterItems,
					}),
					clickhouse_sql: [],
					id: uuid(),
				},
				title: GraphTitle.EXTERNAL_CALL_ERROR_PERCENTAGE,
				panelTypes: PANEL_TYPES.TIME_SERIES,
				yAxisUnit: '%',
				id: GraphTitle.EXTERNAL_CALL_ERROR_PERCENTAGE,
			}),
		[servicename, tagFilterItems],
	);

	const selectedTraceTags = useMemo(
		() => JSON.stringify(convertRawQueriesToTraceSelectedTags(queries) || []),
		[queries],
	);

	const externalCallDurationWidget = useMemo(
		() =>
			getWidgetQueryBuilder({
				query: {
					queryType: EQueryType.QUERY_BUILDER,
					promql: [],
					builder: externalCallDuration({
						servicename,
						tagFilterItems,
					}),
					clickhouse_sql: [],
					id: uuid(),
				},
				title: GraphTitle.EXTERNAL_CALL_DURATION,
				panelTypes: PANEL_TYPES.TIME_SERIES,
				yAxisUnit: 'ms',
				id: GraphTitle.EXTERNAL_CALL_DURATION,
				fillSpans: true,
			}),
		[servicename, tagFilterItems],
	);

	const errorApmToTraceQuery = useGetAPMToTracesQueries({
		servicename,
		isExternalCall: true,
		filters: [
			{
				id: uuid().slice(0, 8),
				key: {
					key: 'hasError',
					dataType: DataTypes.bool,
					type: 'tag',
					id: 'hasError--bool--tag--true',
				},
				op: 'in',
				value: ['true'],
			},
		],
	});

	const stepInterval = useMemo(
		() =>
			getStep({
				end: store.getState().globalTime.maxTime,
				inputFormat: 'ns',
				start: store.getState().globalTime.minTime,
			}),
		[],
	);
	const logEventCalledRef = useRef(false);
	useEffect(() => {
		if (!logEventCalledRef.current) {
			const selectedEnvironments = queries.find(
				(val) => val.tagKey === getResourceDeploymentKeys(),
			)?.tagValue;

			logEvent('APM: Service detail page visited', {
				selectedEnvironments,
				resourceAttributeUsed: !!queries?.length,
				section: 'externalMetrics',
			});
			logEventCalledRef.current = true;
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const externalCallRPSWidget = useMemo(
		() =>
			getWidgetQueryBuilder({
				query: {
					queryType: EQueryType.QUERY_BUILDER,
					promql: [],
					builder: externalCallRpsByAddress({
						servicename,
						legend: legend.address,
						tagFilterItems,
					}),
					clickhouse_sql: [],
					id: uuid(),
				},
				title: GraphTitle.EXTERNAL_CALL_RPS_BY_ADDRESS,
				panelTypes: PANEL_TYPES.TIME_SERIES,
				yAxisUnit: 'reqps',
				id: GraphTitle.EXTERNAL_CALL_RPS_BY_ADDRESS,
				fillSpans: true,
			}),
		[servicename, tagFilterItems],
	);

	const externalCallDurationAddressWidget = useMemo(
		() =>
			getWidgetQueryBuilder({
				query: {
					queryType: EQueryType.QUERY_BUILDER,
					promql: [],
					builder: externalCallDurationByAddress({
						servicename,
						legend: legend.address,
						tagFilterItems,
					}),
					clickhouse_sql: [],
					id: uuid(),
				},
				title: GraphTitle.EXTERNAL_CALL_DURATION_BY_ADDRESS,
				panelTypes: PANEL_TYPES.TIME_SERIES,
				yAxisUnit: 'ms',
				id: GraphTitle.EXTERNAL_CALL_DURATION_BY_ADDRESS,
				fillSpans: true,
			}),
		[servicename, tagFilterItems],
	);

	const apmToTraceQuery = useGetAPMToTracesQueries({
		servicename,
		isExternalCall: true,
	});

	const { safeNavigate } = useSafeNavigate();

	const onGraphClickHandler = useGraphClickHandler(
		setSelectedTimeStamp,
		setSelectedData,
	);

	return (
		<>
			<Row className={styles.row} gutter={24}>
				<Col span={12}>
					<GraphControlsPanel
						id="external_call_error_percentage_button"
						onViewTracesClick={onViewTracePopupClick({
							servicename,
							selectedTraceTags,
							timestamp: selectedTimeStamp,
							apmToTraceQuery: errorApmToTraceQuery,
							stepInterval,
							safeNavigate,
						})}
						onViewAPIMonitoringClick={onViewAPIMonitoringPopupClick({
							servicename,
							timestamp: selectedTimeStamp,
							domainName: selectedData?.address || '',
							isError: true,
							stepInterval: 300,
							safeNavigate,
						})}
					/>
					<Card className={styles.card} data-testid="external_call_error_percentage">
						<div className={styles.graphContainer}>
							<Graph
								headerMenuList={MENU_ITEMS}
								widget={externalCallErrorWidget}
								onClickHandler={(xValue, yValue, mouseX, mouseY, data): void => {
									onGraphClickHandler(
										xValue,
										yValue,
										mouseX,
										mouseY,
										'external_call_error_percentage',
										data,
									);
								}}
								onDragSelect={onDragSelect}
								enableDrillDown={SERVICE_DETAIL_DRILLDOWN_ENABLED}
							/>
						</div>
					</Card>
				</Col>

				<Col span={12}>
					<GraphControlsPanel
						id="external_call_duration_button"
						onViewTracesClick={onViewTracePopupClick({
							servicename,
							selectedTraceTags,
							timestamp: selectedTimeStamp,
							apmToTraceQuery,
							stepInterval,
							safeNavigate,
						})}
						onViewAPIMonitoringClick={onViewAPIMonitoringPopupClick({
							servicename,
							timestamp: selectedTimeStamp,
							domainName: selectedData?.address,
							isError: false,
							stepInterval: 300,
							safeNavigate,
						})}
					/>

					<Card className={styles.card} data-testid="external_call_duration">
						<div className={styles.graphContainer}>
							<Graph
								headerMenuList={MENU_ITEMS}
								widget={externalCallDurationWidget}
								onClickHandler={(xValue, yValue, mouseX, mouseY, data): void => {
									onGraphClickHandler(
										xValue,
										yValue,
										mouseX,
										mouseY,
										'external_call_duration',
										data,
									);
								}}
								onDragSelect={onDragSelect}
								enableDrillDown={SERVICE_DETAIL_DRILLDOWN_ENABLED}
							/>
						</div>
					</Card>
				</Col>
			</Row>

			<Row className={styles.row} gutter={24}>
				<Col span={12}>
					<GraphControlsPanel
						id="external_call_rps_by_address_button"
						onViewTracesClick={onViewTracePopupClick({
							servicename,
							selectedTraceTags,
							timestamp: selectedTimeStamp,
							apmToTraceQuery,
							stepInterval,
							safeNavigate,
						})}
						onViewAPIMonitoringClick={onViewAPIMonitoringPopupClick({
							servicename,
							timestamp: selectedTimeStamp,
							domainName: selectedData?.address,
							isError: false,
							stepInterval: 300,
							safeNavigate,
						})}
					/>
					<Card className={styles.card} data-testid="external_call_rps_by_address">
						<div className={styles.graphContainer}>
							<Graph
								widget={externalCallRPSWidget}
								headerMenuList={MENU_ITEMS}
								onClickHandler={(xValue, yValue, mouseX, mouseY, data): Promise<void> =>
									onGraphClickHandler(
										xValue,
										yValue,
										mouseX,
										mouseY,
										'external_call_rps_by_address',
										data,
									)
								}
								onDragSelect={onDragSelect}
								enableDrillDown={SERVICE_DETAIL_DRILLDOWN_ENABLED}
							/>
						</div>
					</Card>
				</Col>

				<Col span={12}>
					<GraphControlsPanel
						id="external_call_duration_by_address_button"
						onViewTracesClick={onViewTracePopupClick({
							servicename,
							selectedTraceTags,
							timestamp: selectedTimeStamp,
							apmToTraceQuery,
							stepInterval,
							safeNavigate,
						})}
						onViewAPIMonitoringClick={onViewAPIMonitoringPopupClick({
							servicename,
							timestamp: selectedTimeStamp,
							domainName: selectedData?.address,
							isError: false,
							stepInterval: 300,
							safeNavigate,
						})}
					/>

					<Card
						className={styles.card}
						data-testid="external_call_duration_by_address"
					>
						<div className={styles.graphContainer}>
							<Graph
								widget={externalCallDurationAddressWidget}
								headerMenuList={MENU_ITEMS}
								onClickHandler={(xValue, yValue, mouseX, mouseY, data): void => {
									onGraphClickHandler(
										xValue,
										yValue,
										mouseX,
										mouseY,
										'external_call_duration_by_address',
										data,
									);
								}}
								onDragSelect={onDragSelect}
								enableDrillDown={SERVICE_DETAIL_DRILLDOWN_ENABLED}
							/>
						</div>
					</Card>
				</Col>
			</Row>
		</>
	);
}

export default External;
