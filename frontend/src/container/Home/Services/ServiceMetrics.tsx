import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { QueryKey } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { Button } from '@signozhq/ui/button';
import { Select } from '@signozhq/ui/select';
import { Skeleton } from '@signozhq/ui/skeleton';
import TanStackTable from 'components/TanStackTableView';
import logEvent from 'api/common/logEvent';
import ROUTES from 'constants/routes';
import {
	getQueryRangeRequestData,
	getServiceListFromQuery,
} from 'container/ServiceApplication/utils';
import { useGetQueriesRange } from 'hooks/queryBuilder/useGetQueriesRange';
import useGetTopLevelOperations from 'hooks/useGetTopLevelOperations';
import useResourceAttribute from 'hooks/useResourceAttribute';
import { convertRawQueriesToTraceSelectedTags } from 'hooks/useResourceAttribute/utils';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import { AppLink } from 'lib/router/AppLink';
import { navigate } from 'lib/router/navigation';
import { ArrowRight, ArrowUpRight } from '@signozhq/icons';
import Card from 'periscope/components/Card/Card';
import { useAppContext } from 'providers/App/App';
import { IUser } from 'providers/App/types';
import { AppState } from 'store/reducers';
import {
	LicensePlatform,
	LicenseResModel,
} from 'types/api/licensesV3/getActive';
import { ServicesList } from 'types/api/metrics/getService';
import { GlobalReducer } from 'types/reducer/globalTime';
import { Tags } from 'hooks/useResourceAttribute/types';
import { USER_ROLES } from 'types/roles';
import { openInNewTab } from 'utils/navigation';

import triangleRulerUrl from '@/assets/Icons/triangle-ruler.svg';

import { DOCS_LINKS } from '../constants';
import {
	getColumns,
	TIME_PICKER_ITEMS,
	TIME_PICKER_OPTIONS,
} from './constants';

const homeInterval = 30 * 60 * 1000;

const columns = getColumns(true);

// Extracted EmptyState component
const EmptyState = memo(
	({
		user,
		activeLicenseV3,
	}: {
		user: IUser;
		activeLicenseV3: LicenseResModel | null;
	}): JSX.Element => (
		<div className="empty-state-container">
			<div className="empty-state-content-container">
				<div className="empty-state-content">
					<img
						src={triangleRulerUrl}
						alt="empty-alert-icon"
						className="empty-state-icon"
					/>
					<div className="empty-title">You are not sending traces yet.</div>
					<div className="empty-description">
						Start sending traces to see your services.
					</div>
				</div>

				{user?.role !== USER_ROLES.VIEWER && (
					<div className="empty-actions-container">
						<Button
							variant="solid"
							color="secondary"
							size="md"
							suffix={<ArrowRight size={16} />}
							onClick={(): void => {
								void logEvent('Homepage: Get Started clicked', {
									source: 'Service Metrics',
								});

								if (
									activeLicenseV3 &&
									activeLicenseV3.platform === LicensePlatform.CLOUD
								) {
									navigate(ROUTES.GET_STARTED_WITH_CLOUD);
								} else {
									openInNewTab(DOCS_LINKS.ADD_DATA_SOURCE);
								}
							}}
						>
							Get Started
						</Button>

						<Button
							variant="link"
							color="primary"
							size="sm"
							suffix={<ArrowUpRight size={12} />}
							onClick={(): void => {
								void logEvent('Homepage: Learn more clicked', {
									source: 'Service Metrics',
								});
								window.open(
									'https://signoz.io/docs/instrumentation/overview/',
									'_blank',
								);
							}}
						>
							Learn more
						</Button>
					</div>
				)}
			</div>
		</div>
	),
);
EmptyState.displayName = 'EmptyState';

// Extracted ServicesList component
const ServicesListTable = memo(
	({
		services,
		onRowClick,
	}: {
		services: ServicesList[];
		onRowClick: (record: ServicesList, newTab: boolean) => void;
	}): JSX.Element => (
		<div
			className="services-list-container home-data-item-container metrics-services-list"
			data-testid="home-services-table"
		>
			<div className="services-list">
				<TanStackTable<ServicesList>
					columns={columns}
					data={services}
					getRowKey={(record): string => record.serviceName}
					getRowTestId={(record): string =>
						`home-services-row-${record.serviceName}`
					}
					onRowClick={(record): void => onRowClick(record, false)}
					onRowClickNewTab={(record): void => onRowClick(record, true)}
					disableVirtualScroll
				/>
			</div>
		</div>
	),
);
ServicesListTable.displayName = 'ServicesListTable';

function ServiceMetrics({
	onUpdateChecklistDoneItem,
	loadingUserPreferences,
}: {
	onUpdateChecklistDoneItem: (itemKey: string) => void;
	loadingUserPreferences: boolean;
}): JSX.Element {
	const { selectedTime: globalSelectedInterval } = useSelector<
		AppState,
		GlobalReducer
	>((state) => state.globalTime);

	const { user, activeLicense } = useAppContext();

	const [timeRange, setTimeRange] = useState(() => {
		const now = new Date().getTime();
		return {
			startTime: now - homeInterval,
			endTime: now,
			selectedInterval: homeInterval,
		};
	});

	const { queries } = useResourceAttribute();
	const { safeNavigate } = useSafeNavigate();

	const selectedTags = useMemo(
		() => (convertRawQueriesToTraceSelectedTags(queries) as Tags[]) || [],
		[queries],
	);

	const [isError, setIsError] = useState(false);

	const queryKey: QueryKey = useMemo(
		() => [
			timeRange.startTime,
			timeRange.endTime,
			selectedTags,
			globalSelectedInterval,
		],
		[
			timeRange.startTime,
			timeRange.endTime,
			selectedTags,
			globalSelectedInterval,
		],
	);

	const {
		data,
		isLoading: isLoadingTopLevelOperations,
		isError: isErrorTopLevelOperations,
	} = useGetTopLevelOperations(queryKey, {
		start: timeRange.startTime * 1e6,
		end: timeRange.endTime * 1e6,
	});

	const handleTimeIntervalChange = useCallback((value: number): void => {
		const timeInterval = TIME_PICKER_OPTIONS.find(
			(option) => option.value === value,
		);

		void logEvent('Homepage: Services time interval updated', {
			updatedTimeInterval: timeInterval?.label,
		});

		const now = new Date();
		setTimeRange({
			startTime: now.getTime() - value,
			endTime: now.getTime(),
			selectedInterval: value,
		});
	}, []);

	const topLevelOperations = useMemo(() => Object.entries(data || {}), [data]);

	const queryRangeRequestData = useMemo(
		() =>
			getQueryRangeRequestData({
				topLevelOperations,
				globalSelectedInterval,
			}),
		[globalSelectedInterval, topLevelOperations],
	);

	const dataQueries = useGetQueriesRange(queryRangeRequestData, {
		queryKey: useMemo(
			() => [
				`GetMetricsQueryRange-home-${globalSelectedInterval}`,
				timeRange.endTime,
				timeRange.startTime,
				globalSelectedInterval,
			],
			[globalSelectedInterval, timeRange.endTime, timeRange.startTime],
		),
		keepPreviousData: true,
		enabled: true,
		refetchOnMount: false,
		onError: () => {
			setIsError(true);
		},
	});

	const isLoading = useMemo(
		() => dataQueries.some((query) => query.isLoading),
		[dataQueries],
	);

	const services: ServicesList[] = useMemo(
		() =>
			getServiceListFromQuery({
				queries: dataQueries,
				topLevelOperations,
				isLoading,
			}),
		[dataQueries, topLevelOperations, isLoading],
	);

	const sortedServices = useMemo(
		() => [...services].sort((a, b) => b.p99 - a.p99),
		[services],
	);

	const servicesExist = sortedServices.length > 0;
	const top5Services = useMemo(
		() => sortedServices.slice(0, 5),
		[sortedServices],
	);

	useEffect(() => {
		if (!loadingUserPreferences && servicesExist) {
			onUpdateChecklistDoneItem('SETUP_SERVICES');
		}
	}, [onUpdateChecklistDoneItem, loadingUserPreferences, servicesExist]);

	const handleRowClick = useCallback(
		(record: ServicesList, newTab: boolean) => {
			void logEvent('Homepage: Service clicked', {
				serviceName: record.serviceName,
			});
			safeNavigate(`${ROUTES.APPLICATION}/${record.serviceName}`, {
				newTab,
			});
		},
		[safeNavigate],
	);

	if (isLoadingTopLevelOperations || isLoading) {
		return (
			<Card className="services-list-card home-data-card loading-card">
				<Card.Content>
					<Skeleton active />
				</Card.Content>
			</Card>
		);
	}

	if (isErrorTopLevelOperations || isError) {
		return (
			<Card className="services-list-card home-data-card error-card">
				<Card.Content>
					<Skeleton active />
				</Card.Content>
			</Card>
		);
	}

	return (
		<Card className="services-list-card home-data-card">
			{servicesExist && (
				<Card.Header>
					<div
						className="services-header home-data-card-header"
						data-testid="home-section-services"
					>
						{' '}
						Services
						<div className="services-header-actions">
							<Select
								value={String(timeRange.selectedInterval)}
								onChange={(value: string): void =>
									handleTimeIntervalChange(Number(value))
								}
								items={TIME_PICKER_ITEMS}
								placeholder="Select time range"
								width={150}
							/>
						</div>
					</div>
				</Card.Header>
			)}
			<Card.Content>
				{servicesExist ? (
					<ServicesListTable services={top5Services} onRowClick={handleRowClick} />
				) : (
					<EmptyState user={user} activeLicenseV3={activeLicense} />
				)}
			</Card.Content>

			{servicesExist && (
				<Card.Footer>
					<div className="services-footer home-data-card-footer">
						<AppLink to="/services">
							<Button
								variant="link"
								color="secondary"
								size="sm"
								suffix={<ArrowRight size={12} />}
								onClick={(): void => {
									void logEvent('Homepage: All Services clicked', {});
								}}
							>
								All Services
							</Button>
						</AppLink>
					</div>
				</Card.Footer>
			)}
		</Card>
	);
}

export default memo(ServiceMetrics);
