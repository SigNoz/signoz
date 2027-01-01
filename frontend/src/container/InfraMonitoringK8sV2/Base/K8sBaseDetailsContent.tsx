import { Fragment, useEffect, useMemo, useRef } from 'react';
import {
	BarChart,
	ChevronsLeftRight,
	Compass,
	DraftingCompass,
	LayoutGrid,
	ScrollText,
} from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { Tooltip } from '@signozhq/ui/tooltip';
import { combineInitialAndUserExpression } from 'components/QueryBuilderV2/QueryV2/QuerySearch/utils';
import { QueryParams } from 'constants/query';
import {
	initialQueryBuilderFormValuesMap,
	initialQueryState,
} from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import {
	applySerializedParams,
	serialize,
} from 'lib/compositeQuery/serializer';
import { parseAsString, useQueryState } from 'nuqs';
import { EQueryType } from 'types/common/dashboard';
import {
	LogsAggregatorOperator,
	TracesAggregatorOperator,
} from 'types/common/queryBuilder';
import { openInNewTab } from 'utils/navigation';

import { VIEW_TYPES } from '../constants';
import { useEntityDetailsTime } from '../EntityDetailsUtils/EntityDateTimeSelector/useEntityDetailsTime';
import EntityEvents from '../EntityDetailsUtils/EntityEvents';
import EntityLogs from '../EntityDetailsUtils/EntityLogs';
import { K8S_ENTITY_LOGS_EXPRESSION_KEY } from '../EntityDetailsUtils/EntityLogs/hooks';
import EntityMetrics from '../EntityDetailsUtils/EntityMetrics';
import EntityOverview from '../EntityDetailsUtils/EntityOverview/EntityOverview';
import EntityTraces from '../EntityDetailsUtils/EntityTraces';
import { K8S_ENTITY_TRACES_EXPRESSION_KEY } from '../EntityDetailsUtils/EntityTraces/hooks';
import {
	useInfraMonitoringEventsFilters,
	useInfraMonitoringLogFilters,
	useInfraMonitoringTracesFilters,
	useInfraMonitoringView,
} from '../hooks';

import { ENTITY_TAB_DATA_VIEWS } from './assistantContext/constants';
import { useInfraEntityAssistantPath } from './assistantContext/useInfraEntityAssistantPath';
import { EntityCountsSection } from './components/EntityCountsSection/EntityCountsSection';
import { EntityMetadataItem } from './components/EntityMetadataItem/EntityMetadataItem';
import { K8sBaseDetailsContentProps } from './types';
import { getDrawerDurationMs } from './useDrawerLifecycleStore';

import styles from '../EntityDetailsUtils/entityDetails.module.scss';
import { logInfraDrawerTabViewedEvent } from 'container/InfraMonitoringK8sV2/EntityDetailsUtils/events';
import { logInfraExplorerNavigatedEvent } from 'container/InfraMonitoringK8sV2/Base/events';

// eslint-disable-next-line sonarjs/cognitive-complexity
export default function K8sBaseDetailsContent<T>({
	entity,
	category,
	metadataConfig,
	countsConfig,
	getCountsFilterExpression,
	selectedItem,
	handleClose,
	entityWidgetInfo,
	getEntityQueryPayload,
	queryKeyPrefix,
	hideDetailViewTabs,
	tabsConfig,
	customTabs,
	logsAndTracesInitialExpression,
	eventsInitialExpression,
	entityAttributes,
	entityName,
}: K8sBaseDetailsContentProps<T>): JSX.Element {
	const { timeRange, selectedInterval, handleTimeChange } =
		useEntityDetailsTime();

	const tabVisibility = useMemo(
		() => ({
			// Declared per category, since only a kubernetes resource relates to others
			showOverview: false,
			showMetrics: true,
			showLogs: true,
			showTraces: true,
			showEvents: true,
			...tabsConfig,
		}),
		[tabsConfig],
	);

	const [selectedView, setSelectedView] = useInfraMonitoringView();

	const validTabs = useMemo(() => {
		const tabs: string[] = [];
		if (tabVisibility.showOverview) {
			tabs.push(VIEW_TYPES.OVERVIEW);
		}
		if (tabVisibility.showMetrics) {
			tabs.push(VIEW_TYPES.METRICS);
		}
		if (tabVisibility.showLogs) {
			tabs.push(VIEW_TYPES.LOGS);
		}
		if (tabVisibility.showTraces) {
			tabs.push(VIEW_TYPES.TRACES);
		}
		if (tabVisibility.showEvents) {
			tabs.push(VIEW_TYPES.EVENTS);
		}
		if (customTabs) {
			tabs.push(...customTabs.map((t) => t.key));
		}
		return tabs;
	}, [tabVisibility, customTabs]);

	const defaultView = validTabs[0] || VIEW_TYPES.METRICS;

	useEffect(() => {
		if (
			!hideDetailViewTabs &&
			selectedView &&
			!validTabs.includes(selectedView)
		) {
			void setSelectedView(defaultView);
		}
	}, [
		hideDetailViewTabs,
		selectedView,
		validTabs,
		defaultView,
		setSelectedView,
	]);

	// An absent view param lands on the first tab the category offers
	const effectiveView = hideDetailViewTabs
		? VIEW_TYPES.METRICS
		: (selectedView ?? defaultView);

	useInfraEntityAssistantPath({
		category,
		attributes: entityAttributes,
		view: effectiveView,
		dataView: ENTITY_TAB_DATA_VIEWS.get(effectiveView),
		initialExpression:
			effectiveView === VIEW_TYPES.EVENTS
				? eventsInitialExpression
				: logsAndTracesInitialExpression,
		// EntityOverview adds its own, since it holds the related list picked there
		isActive: effectiveView !== VIEW_TYPES.OVERVIEW,
	});

	// Wait until the view is a valid tab so we don't log a pending value before
	// the validation effect above corrects an out-of-scope query param
	const loggedDefaultTabFor = useRef<string | null>(null);
	useEffect(() => {
		const visitKey = `${category}:${selectedItem}`;
		if (
			loggedDefaultTabFor.current === visitKey ||
			!validTabs.includes(effectiveView)
		) {
			return;
		}
		loggedDefaultTabFor.current = visitKey;
		logInfraDrawerTabViewedEvent(category, effectiveView, true);
	}, [validTabs, effectiveView, category, selectedItem]);

	const [, setLogFiltersParam] = useInfraMonitoringLogFilters();
	const [, setTracesFiltersParam] = useInfraMonitoringTracesFilters();
	const [, setEventsFiltersParam] = useInfraMonitoringEventsFilters();
	const [userLogsExpression] = useQueryState(
		K8S_ENTITY_LOGS_EXPRESSION_KEY,
		parseAsString,
	);
	const [userTracesExpression] = useQueryState(
		K8S_ENTITY_TRACES_EXPRESSION_KEY,
		parseAsString,
	);

	const handleTabChange = (value: string | null): void => {
		if (!value) {
			return;
		}
		void setSelectedView(value);
		void setLogFiltersParam(null);
		void setTracesFiltersParam(null);
		void setEventsFiltersParam(null);
		logInfraDrawerTabViewedEvent(category, value, false);
	};

	const handleExplorePagesRedirect = (): void => {
		const urlQuery = new URLSearchParams();

		if (selectedInterval !== 'custom') {
			urlQuery.set(QueryParams.relativeTime, selectedInterval);
		} else {
			urlQuery.delete(QueryParams.relativeTime);
			// Explorer URL params are in milliseconds, timeRange is in seconds
			urlQuery.set(QueryParams.startTime, (timeRange.startTime * 1000).toString());
			urlQuery.set(QueryParams.endTime, (timeRange.endTime * 1000).toString());
		}

		logInfraExplorerNavigatedEvent({
			entityType: category,
			destination:
				effectiveView === VIEW_TYPES.LOGS ? 'logs_explorer' : 'traces_explorer',
			source: 'tab_cta_button',
			tab: effectiveView,
			sourceKey: null,
			drawerDurationMsAtNavigation: getDrawerDurationMs(),
		});

		if (effectiveView === VIEW_TYPES.LOGS) {
			const fullExpression = combineInitialAndUserExpression(
				logsAndTracesInitialExpression,
				userLogsExpression || '',
			);

			const compositeQuery = {
				...initialQueryState,
				queryType: EQueryType.QUERY_BUILDER,
				builder: {
					...initialQueryState.builder,
					queryData: [
						{
							...initialQueryBuilderFormValuesMap.logs,
							aggregateOperator: LogsAggregatorOperator.NOOP,
							expression: fullExpression,
							filter: { expression: fullExpression },
						},
					],
				},
			};

			applySerializedParams(serialize(compositeQuery), urlQuery);

			openInNewTab(`${ROUTES.LOGS_EXPLORER}?${urlQuery.toString()}`);
		} else if (effectiveView === VIEW_TYPES.TRACES) {
			const fullExpression = combineInitialAndUserExpression(
				logsAndTracesInitialExpression,
				userTracesExpression || '',
			);

			const compositeQuery = {
				...initialQueryState,
				queryType: EQueryType.QUERY_BUILDER,
				builder: {
					...initialQueryState.builder,
					queryData: [
						{
							...initialQueryBuilderFormValuesMap.traces,
							aggregateOperator: TracesAggregatorOperator.NOOP,
							expression: fullExpression,
							filter: { expression: fullExpression },
						},
					],
				},
			};

			applySerializedParams(serialize(compositeQuery), urlQuery);

			openInNewTab(`${ROUTES.TRACES_EXPLORER}?${urlQuery.toString()}`);
		}
	};

	return (
		<>
			<div className={styles.entityDetailsEntity}>
				<div className={styles.entityDetailsGrid}>
					{metadataConfig.map((config) => {
						const value = config.getValue(entity);

						return (
							<EntityMetadataItem
								key={config.label}
								label={config.label}
								value={String(value)}
								renderedValue={config.render?.(value, entity)}
							/>
						);
					})}
				</div>

				{countsConfig &&
					countsConfig.length > 0 &&
					selectedItem &&
					getCountsFilterExpression && (
						<EntityCountsSection
							entity={entity}
							countsConfig={countsConfig}
							selectedItem={selectedItem}
							filterExpression={getCountsFilterExpression(entity)}
							closeDrawer={handleClose}
							entityType={category}
							activeTab={effectiveView}
						/>
					)}
			</div>

			{!hideDetailViewTabs && (
				<div className={styles.viewsTabsContainer}>
					<ToggleGroup
						variant="outlined"
						color="secondary"
						size="sm"
						type="single"
						onChange={handleTabChange}
						value={effectiveView}
						testId="drawer-tab-bar"
						items={[
							...(tabVisibility.showOverview
								? [
										{
											value: VIEW_TYPES.OVERVIEW,
											label: (
												<div className={styles.viewTitle}>
													<LayoutGrid size={14} />
													Overview
												</div>
											),
										},
									]
								: []),
							...(tabVisibility.showMetrics
								? [
										{
											value: VIEW_TYPES.METRICS,
											label: (
												<div className={styles.viewTitle}>
													<BarChart size={14} />
													Metrics
												</div>
											),
										},
									]
								: []),
							...(tabVisibility.showLogs
								? [
										{
											value: VIEW_TYPES.LOGS,
											label: (
												<div className={styles.viewTitle}>
													<ScrollText size={14} />
													Logs
												</div>
											),
										},
									]
								: []),
							...(tabVisibility.showTraces
								? [
										{
											value: VIEW_TYPES.TRACES,
											label: (
												<div className={styles.viewTitle}>
													<DraftingCompass size={14} />
													Traces
												</div>
											),
										},
									]
								: []),
							...(tabVisibility.showEvents
								? [
										{
											value: VIEW_TYPES.EVENTS,
											label: (
												<div className={styles.viewTitle}>
													<ChevronsLeftRight size={14} />
													Events
												</div>
											),
										},
									]
								: []),
							...(customTabs?.map((tab) => ({
								value: tab.key,
								label: (
									<div className={styles.viewTitle}>
										{tab.icon}
										{tab.label}
									</div>
								),
							})) ?? []),
						]}
					/>

					{effectiveView === VIEW_TYPES.LOGS && (
						<Tooltip title="Go to Logs Explorer" side="left">
							<Button
								aria-label="Action"
								variant="ghost"
								size="sm"
								icon
								color="secondary"
								testId="open-logs-explorer"
								onClick={handleExplorePagesRedirect}
							>
								<Compass size={18} />
							</Button>
						</Tooltip>
					)}
					{effectiveView === VIEW_TYPES.TRACES && (
						<Tooltip title="Go to Traces Explorer" side="left">
							<Button
								aria-label="Action"
								variant="ghost"
								size="sm"
								icon
								color="secondary"
								testId="open-traces-explorer"
								onClick={handleExplorePagesRedirect}
							>
								<Compass size={18} />
							</Button>
						</Tooltip>
					)}
				</div>
			)}

			{effectiveView === VIEW_TYPES.OVERVIEW && tabVisibility.showOverview && (
				<EntityOverview
					category={category}
					attributes={entityAttributes}
					entity={entity}
					entityName={entityName}
					queryKeyPrefix={queryKeyPrefix}
				/>
			)}
			{effectiveView === VIEW_TYPES.METRICS && (
				<EntityMetrics<T>
					entity={entity}
					entityWidgetInfo={entityWidgetInfo}
					getEntityQueryPayload={getEntityQueryPayload}
					category={category}
					queryKey={`${queryKeyPrefix}Metrics`}
					view={VIEW_TYPES.METRICS}
				/>
			)}
			{effectiveView === VIEW_TYPES.LOGS && (
				<EntityLogs
					queryKey={`${queryKeyPrefix}Logs`}
					category={category}
					initialExpression={logsAndTracesInitialExpression}
				/>
			)}
			{effectiveView === VIEW_TYPES.TRACES && (
				<EntityTraces
					queryKey={`${queryKeyPrefix}Traces`}
					category={category}
					initialExpression={logsAndTracesInitialExpression}
				/>
			)}
			{effectiveView === VIEW_TYPES.EVENTS && tabVisibility.showEvents && (
				<EntityEvents
					queryKey={`${queryKeyPrefix}Events`}
					initialExpression={eventsInitialExpression}
					category={category}
				/>
			)}
			{customTabs?.map((tab) =>
				effectiveView === tab.key ? (
					<Fragment key={tab.key}>
						{tab.render({
							entity,
							timeRange,
							selectedInterval,
							handleTimeChange,
						})}
					</Fragment>
				) : null,
			)}
		</>
	);
}
