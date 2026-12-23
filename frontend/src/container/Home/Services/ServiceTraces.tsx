import React, { useCallback, useEffect, useMemo, useState } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux'; // old code, TODO: fix this correctly
import { Button } from '@signozhq/ui/button';
import { Select } from '@signozhq/ui/select';
import { Skeleton } from '@signozhq/ui/skeleton';
import TanStackTable from 'components/TanStackTableView';
import logEvent from 'api/common/logEvent';
import ROUTES from 'constants/routes';
import { useQueryService } from 'hooks/useQueryService';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import { AppLink } from 'lib/router/AppLink';
import { navigate } from 'lib/router/navigation';
import { ArrowRight, ArrowUpRight } from '@signozhq/icons';
import Card from 'periscope/components/Card/Card';
import { useAppContext } from 'providers/App/App';
import { AppState } from 'store/reducers';
import { LicensePlatform } from 'types/api/licensesV3/getActive';
import { ServicesList } from 'types/api/metrics/getService';
import { GlobalReducer } from 'types/reducer/globalTime';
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

const columns = getColumns(false);

export default function ServiceTraces({
	onUpdateChecklistDoneItem,
	loadingUserPreferences,
}: {
	onUpdateChecklistDoneItem: (itemKey: string) => void;
	loadingUserPreferences: boolean;
}): JSX.Element {
	const { selectedTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	const { user, activeLicense } = useAppContext();

	const now = new Date().getTime();
	const [timeRange, setTimeRange] = useState({
		startTime: now - homeInterval,
		endTime: now,
		selectedInterval: homeInterval,
	});

	const { safeNavigate } = useSafeNavigate();

	// Fetch Services
	const {
		data: services,
		isLoading: isServicesLoading,
		isFetching: isServicesFetching,
		isError: isServicesError,
	} = useQueryService({
		minTime: timeRange.startTime * 1e6,
		maxTime: timeRange.endTime * 1e6,
		selectedTime,
		selectedTags: [],
		options: {
			enabled: true,
		},
	});

	const sortedServices = useMemo(
		() => services?.sort((a, b) => b.p99 - a.p99) || [],
		[services],
	);

	const servicesExist = useMemo(
		() => sortedServices.length > 0,
		[sortedServices],
	);
	const top5Services = useMemo(
		() => sortedServices.slice(0, 5),
		[sortedServices],
	);

	useEffect(() => {
		if (servicesExist && !loadingUserPreferences) {
			onUpdateChecklistDoneItem('SETUP_SERVICES');
		}
	}, [servicesExist, onUpdateChecklistDoneItem, loadingUserPreferences]);

	const handleTimeIntervalChange = useCallback((value: number): void => {
		const now = new Date();

		const timeInterval = TIME_PICKER_OPTIONS.find(
			(option) => option.value === value,
		);

		void logEvent('Homepage: Services time interval updated', {
			updatedTimeInterval: timeInterval?.label,
		});

		setTimeRange({
			startTime: now.getTime() - value,
			endTime: now.getTime(),
			selectedInterval: value,
		});
	}, []);

	const emptyStateCard = useMemo(
		() => (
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
										source: 'Service Traces',
									});

									if (
										activeLicense &&
										activeLicense.platform === LicensePlatform.CLOUD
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
										source: 'Service Traces',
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
		[user?.role, activeLicense],
	);

	const openService = useCallback(
		(record: ServicesList, newTab: boolean): void => {
			void logEvent('Homepage: Service clicked', {
				serviceName: record.serviceName,
			});

			safeNavigate(`${ROUTES.APPLICATION}/${record.serviceName}`, { newTab });
		},
		[safeNavigate],
	);

	const renderDashboardsList = useCallback(
		() => (
			<div
				className="services-list-container home-data-item-container traces-services-list"
				data-testid="home-services-table"
			>
				<div className="services-list">
					<TanStackTable<ServicesList>
						columns={columns}
						data={top5Services}
						getRowKey={(record): string => record.serviceName}
						getRowTestId={(record): string =>
							`home-services-row-${record.serviceName}`
						}
						onRowClick={(record): void => openService(record, false)}
						onRowClickNewTab={(record): void => openService(record, true)}
						disableVirtualScroll
					/>
				</div>
			</div>
		),
		[top5Services, openService],
	);

	if (isServicesLoading || isServicesFetching) {
		return (
			<Card className="dashboards-list-card home-data-card loading-card">
				<Card.Content>
					<Skeleton active />
				</Card.Content>
			</Card>
		);
	}

	if (isServicesError) {
		return (
			<Card className="dashboards-list-card home-data-card">
				<Card.Content>
					<Skeleton active />
				</Card.Content>
			</Card>
		);
	}

	return (
		<Card className="dashboards-list-card home-data-card">
			{servicesExist && (
				<Card.Header>
					<div
						className="services-header home-data-card-header"
						data-testid="home-section-services"
					>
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
				{servicesExist ? renderDashboardsList() : emptyStateCard}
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
