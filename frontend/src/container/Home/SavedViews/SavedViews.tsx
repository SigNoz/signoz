import { useEffect, useMemo, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Skeleton } from '@signozhq/ui/skeleton';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { AppLink } from 'lib/router/AppLink';
import logEvent from 'api/common/logEvent';
import { useListSavedViews } from 'api/generated/services/saved-view';
import {
	SavedviewtypesSavedViewDTO,
	SavedviewtypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import ROUTES from 'constants/routes';
import { getSavedViewQuery } from 'container/SavedViews/utils/getSavedViewQuery';
import { useHandleExplorerTabChange } from 'hooks/useHandleExplorerTabChange';
import { SOURCEPAGE_VS_ROUTES } from 'container/SavedViews/constants';
import Card from 'periscope/components/Card/Card';
import { useAppContext } from 'providers/App/App';
import { USER_ROLES } from 'types/roles';

import floppyDiscUrl from '@/assets/Icons/floppy-disc.svg';

import { getItemIcon } from '../constants';
import {
	ArrowRight,
	ArrowUpRight,
	BarChart,
	Compass,
	DraftingCompass,
	ScrollText,
} from '@signozhq/icons';

export default function SavedViews({
	onUpdateChecklistDoneItem,
	loadingUserPreferences,
}: {
	onUpdateChecklistDoneItem: (itemKey: string) => void;
	loadingUserPreferences: boolean;
}): JSX.Element {
	const { user } = useAppContext();
	const [selectedEntity, setSelectedEntity] = useState<string>('logs');
	const [selectedEntityViews, setSelectedEntityViews] = useState<
		SavedviewtypesSavedViewDTO[]
	>([]);

	const {
		data: logsViewsData,
		isLoading: logsViewsLoading,
		isError: logsViewsError,
	} = useListSavedViews({ source: SavedviewtypesSourceDTO.logs });

	const {
		data: tracesViewsData,
		isLoading: tracesViewsLoading,
		isError: tracesViewsError,
	} = useListSavedViews({ source: SavedviewtypesSourceDTO.traces });

	const {
		data: metricsViewsData,
		isLoading: metricsViewsLoading,
		isError: metricsViewsError,
	} = useListSavedViews({ source: SavedviewtypesSourceDTO.metrics });

	const logsViews = useMemo(
		() => [...(logsViewsData?.data || [])],
		[logsViewsData],
	);

	const tracesViews = useMemo(
		() => [...(tracesViewsData?.data || [])],
		[tracesViewsData],
	);

	const metricsViews = useMemo(
		() => [...(metricsViewsData?.data || [])],
		[metricsViewsData],
	);

	useEffect(() => {
		if (selectedEntity === 'logs') {
			setSelectedEntityViews(logsViews);
		} else if (selectedEntity === 'traces') {
			setSelectedEntityViews(tracesViews);
		} else if (selectedEntity === 'metrics') {
			setSelectedEntityViews(metricsViews);
		}
	}, [selectedEntity, logsViews, tracesViews, metricsViews]);

	const hasTracesViews = tracesViews.length > 0;
	const hasLogsViews = logsViews.length > 0;
	const hasMetricsViews = metricsViews.length > 0;

	const hasSavedViews = hasTracesViews || hasLogsViews || hasMetricsViews;

	const { handleExplorerTabChange } = useHandleExplorerTabChange();

	const handleRedirectQuery = (view: SavedviewtypesSavedViewDTO): void => {
		void logEvent('Homepage: Saved view clicked', {
			viewId: view.id,
			viewName: view.spec.displayName,
			entity: selectedEntity,
		});

		handleExplorerTabChange(
			view.spec.panelType,
			{
				query: getSavedViewQuery(view),
				viewKey: view.id,
			},
			SOURCEPAGE_VS_ROUTES[selectedEntity],
		);
	};

	useEffect(() => {
		if (hasSavedViews && !loadingUserPreferences) {
			onUpdateChecklistDoneItem('SETUP_SAVED_VIEWS');
		}
	}, [hasSavedViews, onUpdateChecklistDoneItem, loadingUserPreferences]);

	const getStartedLink = useMemo(() => {
		if (selectedEntity === 'logs') {
			return ROUTES.LOGS_EXPLORER;
		}
		if (selectedEntity === 'traces') {
			return ROUTES.TRACES_EXPLORER;
		}
		if (selectedEntity === 'metrics') {
			return ROUTES.METRICS_EXPLORER_EXPLORER;
		}
		return '';
	}, [selectedEntity]);

	const emptyStateCard = (): JSX.Element => (
		<div className="empty-state-container">
			<div className="empty-state-content-container">
				<div className="empty-state-content">
					<img
						src={floppyDiscUrl}
						alt="empty-alert-icon"
						className="empty-state-icon"
					/>

					<div className="empty-title">You have not saved any views yet.</div>

					{user?.role !== USER_ROLES.VIEWER && (
						<div className="empty-description">
							Explore your data and save them as views.
						</div>
					)}
				</div>

				{user?.role !== USER_ROLES.VIEWER && (
					<div className="empty-actions-container">
						<AppLink to={getStartedLink}>
							<Button
								size="md"
								variant="solid"
								color="secondary"
								suffix={<ArrowRight size={16} />}
								testId="saved-views-get-started"
								onClick={(): void => {
									void logEvent('Homepage: Get Started clicked', {
										source: 'Saved Views',
										entity: selectedEntity,
									});
								}}
							>
								Get Started
							</Button>
						</AppLink>

						<Button
							variant="link"
							color="primary"
							size="sm"
							suffix={<ArrowUpRight size={12} />}
							onClick={(): void => {
								void logEvent('Homepage: Learn more clicked', {
									source: 'Saved Views',
									entity: selectedEntity,
								});

								window.open(
									'https://signoz.io/docs/metrics-management/metrics-explorer/#saved-views-in-metrics-explorer',
									'_blank',
									'noopener noreferrer',
								);
							}}
						>
							Learn more
						</Button>
					</div>
				)}
			</div>
		</div>
	);

	const renderSavedViews = (): JSX.Element => (
		<div className="saved-views-list-container home-data-item-container">
			<div className="saved-views-list">
				{selectedEntityViews.slice(0, 5).map((view) => (
					<div
						role="button"
						tabIndex={0}
						className="saved-view-item home-data-item"
						key={view.id}
						onClick={(): void => handleRedirectQuery(view)}
						onKeyDown={(e): void => {
							if (e.key === 'Enter') {
								handleRedirectQuery(view);
							}
						}}
					>
						<div className="saved-view-item-name-container home-data-item-name-container">
							<img
								src={getItemIcon(String(view.id))}
								alt="alert-rules"
								className="alert-rules-img"
							/>

							<div className="saved-view-item-name home-data-item-name">
								{view.spec.displayName}
							</div>
						</div>

						<Button
							variant="link"
							color="secondary"
							size="sm"
							icon
							aria-label="Open view"
							onClick={(): void => handleRedirectQuery(view)}
						>
							<Compass size={16} />
						</Button>
					</div>
				))}

				{selectedEntityViews.length === 0 && (
					<div className="saved-views-list-empty-state">
						<div className="saved-views-list-empty-state-message">
							No saved views found.
						</div>
					</div>
				)}

				{selectedEntity === 'logs' && logsViewsError && (
					<div className="logs-saved-views-error-container">
						<div className="logs-saved-views-error-message">
							Oops, something went wrong while loading your saved views.
						</div>
					</div>
				)}

				{selectedEntity === 'traces' && tracesViewsError && (
					<div className="traces-saved-views-error-container">
						<div className="traces-saved-views-error-message">
							Oops, something went wrong while loading your saved views.
						</div>
					</div>
				)}

				{selectedEntity === 'metrics' && metricsViewsError && (
					<div className="metrics-saved-views-error-container">
						<div className="metrics-saved-views-error-message">
							Oops, something went wrong while loading your saved views.
						</div>
					</div>
				)}
			</div>
		</div>
	);

	const handleTabChange = (tab: string): void => {
		void logEvent('Homepage: Saved views switched', {
			tab,
		});
		let currentViews: SavedviewtypesSavedViewDTO[] = [];
		if (tab === 'logs') {
			currentViews = logsViews;
		} else if (tab === 'traces') {
			currentViews = tracesViews;
		} else if (tab === 'metrics') {
			currentViews = metricsViews;
		}
		setSelectedEntityViews(currentViews);
		setSelectedEntity(tab);
	};

	if (logsViewsLoading || tracesViewsLoading || metricsViewsLoading) {
		return (
			<Card className="saved-views-list-card home-data-card loading-card">
				<Card.Content>
					<Skeleton active />
				</Card.Content>
			</Card>
		);
	}

	if (logsViewsError || tracesViewsError || metricsViewsError) {
		return (
			<Card className="saved-views-list-card home-data-card error-card">
				<Card.Content>
					<Skeleton active />
				</Card.Content>
			</Card>
		);
	}

	return (
		<Card className="saved-views-list-card home-data-card">
			{hasSavedViews && (
				<Card.Header>
					<div
						className="saved-views-header home-data-card-header"
						data-testid="home-section-saved-views"
					>
						Saved Views
						<div className="saved-views-header-actions">
							<ToggleGroup
								type="single"
								variant="outlined"
								color="secondary"
								size="sm"
								value={selectedEntity}
								onChange={handleTabChange}
								items={[
									{ value: 'logs', label: 'Logs', prefix: <ScrollText size={14} /> },
									{
										value: 'traces',
										label: 'Traces',
										prefix: <DraftingCompass size={14} />,
									},
									{
										value: 'metrics',
										label: 'Metrics',
										prefix: <BarChart size={14} />,
									},
								]}
							/>
						</div>
					</div>
				</Card.Header>
			)}

			<Card.Content>
				{selectedEntityViews.length > 0 ? renderSavedViews() : emptyStateCard()}
			</Card.Content>
		</Card>
	);
}
