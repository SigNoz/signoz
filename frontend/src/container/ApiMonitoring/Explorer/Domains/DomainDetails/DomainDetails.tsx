import { useCallback, useEffect, useMemo, useState } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { Drawer } from '@signozhq/ui/drawer';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import CloseOnOutsidePress from 'components/DetailsPanel/CloseOnOutsidePress/CloseOnOutsidePress';
import { QuerySearchV2Provider } from 'components/QueryBuilderV2';
import DateTimeSelectionV2 from 'container/TopNav/DateTimeSelectionV2';
import {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import GetMinMax from 'lib/getMinMax';
import { AppState } from 'store/reducers';
import { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import { GlobalReducer } from 'types/reducer/globalTime';

import {
	ALL_ENDPOINTS_EXPRESSION_KEY,
	ENDPOINT_STATS_EXPRESSION_KEY,
} from '../../../filterParamKeys';
import { useApiMonitoringParams } from '../../../queryParams';
import { getDomainScopeExpression } from '../../../utils';
import AllEndPoints from './AllEndPoints';
import DomainMetrics from './components/DomainMetrics';
import DomainNavigation from './components/DomainNavigation';
import { VIEW_TYPES, VIEWS } from './constants';
import EndPointDetails from './EndPointDetails';
import TopErrors from './TopErrors';

import './DomainDetails.styles.scss';

const TimeRangeOffset = 1000000000;

function DomainDetails({
	domainData,
	handleClose,
	selectedDomainIndex,
	setSelectedDomainIndex,
	domainListLength,
	domainListFilterExpression,
}: {
	domainData: any;
	handleClose: () => void;
	selectedDomainIndex: number;
	setSelectedDomainIndex: (index: number) => void;
	domainListLength: number;
	domainListFilterExpression: string;
}): JSX.Element {
	const [params, setParams] = useApiMonitoringParams();
	const [selectedView, setSelectedView] = useState<VIEWS>(
		(params.selectedView as VIEWS) || VIEWS.ALL_ENDPOINTS,
	);
	const [selectedEndPointName, setSelectedEndPointName] = useState<string>(
		params.selectedEndPointName || '',
	);
	const [endPointsGroupBy, setEndPointsGroupBy] = useState<
		IBuilderQuery['groupBy']
	>([]);

	const domainName = domainData?.domainName ?? '';
	const allEndpointsScope = useMemo(
		() => getDomainScopeExpression(domainName),
		[domainName],
	);
	const endPointStatsScope = useMemo(
		() => getDomainScopeExpression(domainName, selectedEndPointName),
		[domainName, selectedEndPointName],
	);

	const handleTabChange = (value: string): void => {
		setSelectedView(value as VIEWS);
		setParams({ selectedView: value });
	};

	const handleEndPointChange = (name: string): void => {
		setSelectedEndPointName(name);
		setParams({ selectedEndPointName: name });
	};

	useEffect(() => {
		if (params.selectedView && params.selectedView !== selectedView) {
			setSelectedView(params.selectedView as VIEWS);
		}
		if (
			params.selectedEndPointName !== undefined &&
			params.selectedEndPointName !== selectedEndPointName
		) {
			setSelectedEndPointName(params.selectedEndPointName);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [params.selectedView, params.selectedEndPointName]);

	const { maxTime, minTime, selectedTime } = useSelector<
		AppState,
		GlobalReducer
	>((state) => state.globalTime);

	const startMs = useMemo(
		() => Math.floor(Number(minTime) / TimeRangeOffset),
		[minTime],
	);
	const endMs = useMemo(
		() => Math.floor(Number(maxTime) / TimeRangeOffset),
		[maxTime],
	);

	const [selectedInterval, setSelectedInterval] = useState<Time>(
		(params.selectedInterval as Time) || (selectedTime as Time),
	);

	// Sync params to local selectedInterval state on param change
	useEffect(() => {
		if (params.selectedInterval && params.selectedInterval !== selectedInterval) {
			setSelectedInterval(params.selectedInterval as Time);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [params.selectedInterval]);

	const [modalTimeRange, setModalTimeRange] = useState(() => {
		if (params.modalTimeRange) {
			return params.modalTimeRange;
		}
		return {
			startTime: startMs,
			endTime: endMs,
		};
	});

	// Sync params to local modalTimeRange state on param change
	useEffect(() => {
		if (
			params.modalTimeRange &&
			JSON.stringify(params.modalTimeRange) !== JSON.stringify(modalTimeRange)
		) {
			setModalTimeRange(params.modalTimeRange);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [params.modalTimeRange]);

	const handleTimeChange = useCallback(
		(interval: Time | CustomTimeType, dateTimeRange?: [number, number]): void => {
			setSelectedInterval(interval as Time);
			setParams({ selectedInterval: interval as string });

			if (interval === 'custom' && dateTimeRange) {
				const newRange = {
					startTime: Math.floor(dateTimeRange[0] / 1000),
					endTime: Math.floor(dateTimeRange[1] / 1000),
				};
				setModalTimeRange(newRange);
				setParams({ modalTimeRange: newRange });
			} else {
				const { maxTime, minTime } = GetMinMax(interval);

				const newRange = {
					startTime: Math.floor(minTime / TimeRangeOffset),
					endTime: Math.floor(maxTime / TimeRangeOffset),
				};
				setModalTimeRange(newRange);
				setParams({ modalTimeRange: newRange });
			}
		},
		[setParams],
	);

	const showDomainAt = (index: number): void => {
		setSelectedDomainIndex(index);
		setSelectedEndPointName('');
		setEndPointsGroupBy([]);
		setSelectedView(VIEW_TYPES.ALL_ENDPOINTS);
	};

	return (
		<CloseOnOutsidePress isOpen={!!domainData} onClose={handleClose}>
			<Drawer
				type="inspector"
				stack="overlay"
				width="entity"
				closePosition="start"
				title={domainName}
				open={!!domainData}
				onClose={handleClose}
				testId="domain-details-drawer"
				headerSuffix={
					<>
						<DateTimeSelectionV2
							showAutoRefresh={false}
							showRefreshText={false}
							onTimeChange={handleTimeChange}
							defaultRelativeTime="5m"
							isModalTimeSelection
							modalSelectedInterval={selectedInterval}
							modalInitialStartTime={modalTimeRange.startTime * 1000}
							modalInitialEndTime={modalTimeRange.endTime * 1000}
						/>
						<DomainNavigation
							isFirst={selectedDomainIndex === 0}
							isLast={selectedDomainIndex === domainListLength - 1}
							onPrevious={(): void => showDomainAt(selectedDomainIndex - 1)}
							onNext={(): void => showDomainAt(selectedDomainIndex + 1)}
						/>
					</>
				}
			>
				{!!domainData && (
					<div className="domain-detail-drawer">
						<DomainMetrics
							domainName={domainData.domainName}
							domainListFilterExpression={domainListFilterExpression}
							timeRange={modalTimeRange}
						/>
						<div className="views-tabs-container">
							<ToggleGroup
								variant="outlined"
								color="secondary"
								type="single"
								onChange={handleTabChange}
								value={selectedView}
								size="md"
								items={[
									{
										value: VIEW_TYPES.ALL_ENDPOINTS,
										label: 'All Endpoints',
										testId: `domain-view-${VIEW_TYPES.ALL_ENDPOINTS}`,
									},
									{
										value: VIEW_TYPES.ENDPOINT_STATS,
										label: 'Endpoint(s) Stats',
										testId: `domain-view-${VIEW_TYPES.ENDPOINT_STATS}`,
									},
									{
										value: VIEW_TYPES.TOP_ERRORS,
										label: 'Top 10 Errors',
										testId: `domain-view-${VIEW_TYPES.TOP_ERRORS}`,
									},
								]}
							/>
						</div>
						{selectedView === VIEW_TYPES.ALL_ENDPOINTS && (
							<QuerySearchV2Provider
								queryParamKey={ALL_ENDPOINTS_EXPRESSION_KEY}
								initialExpression={allEndpointsScope}
								persistOnUnmount
							>
								<AllEndPoints
									domainName={domainData.domainName}
									setSelectedEndPointName={handleEndPointChange}
									setSelectedView={setSelectedView}
									groupBy={endPointsGroupBy}
									setGroupBy={setEndPointsGroupBy}
									timeRange={modalTimeRange}
								/>
							</QuerySearchV2Provider>
						)}

						{selectedView === VIEW_TYPES.ENDPOINT_STATS && (
							<QuerySearchV2Provider
								queryParamKey={ENDPOINT_STATS_EXPRESSION_KEY}
								initialExpression={endPointStatsScope}
								persistOnUnmount
							>
								<EndPointDetails
									domainName={domainData.domainName}
									endPointName={selectedEndPointName}
									setSelectedEndPointName={handleEndPointChange}
									timeRange={modalTimeRange}
									handleTimeChange={handleTimeChange}
								/>
							</QuerySearchV2Provider>
						)}

						{selectedView === VIEW_TYPES.TOP_ERRORS && (
							<TopErrors
								domainName={domainData.domainName}
								timeRange={modalTimeRange}
								initialFilterExpression={domainListFilterExpression}
							/>
						)}
					</div>
				)}
			</Drawer>
		</CloseOnOutsidePress>
	);
}

export default DomainDetails;
