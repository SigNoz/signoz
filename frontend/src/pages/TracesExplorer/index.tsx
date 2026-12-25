import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAppSearchParams } from 'lib/router/useAppSearchParams';
import * as Sentry from '@sentry/react';
import logEvent from 'api/common/logEvent';
import QueryCancelledPlaceholder from 'components/QueryCancelledPlaceholder';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import QuickFiltersLayout from 'components/QuickFilters/QuickFiltersLayout/QuickFiltersLayout';
import { useSignalFieldApis } from 'components/QuickFilters/hooks/useSignalFieldApis';
import { QuickFiltersSource } from 'components/QuickFilters/types';
import WarningPopover from 'components/WarningPopover/WarningPopover';
import { LOCALSTORAGE } from 'constants/localStorage';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import { useExplorerAssistantContext } from 'container/AIAssistant/pageContext/hooks/useExplorerAssistantContext';
import { usePageActions } from 'container/AIAssistant/pageActions/usePageActions';
import ExplorerActions from 'container/ExplorerActions/ExplorerActions';
import {
	ExplorerActionsSource,
	getExportPanelType,
} from 'container/ExplorerActions/utils';
import { useOptionsMenu } from 'container/OptionsMenu';
import LeftToolbarActions from 'container/QueryBuilder/components/ToolbarActions/LeftToolbarActions';
import RightToolbarActions from 'container/QueryBuilder/components/ToolbarActions/RightToolbarActions';
import Toolbar from 'container/Toolbar/Toolbar';
import {
	getExportQueryData,
	getQueryByPanelType,
} from 'container/TracesExplorer/explorerUtils';
import ListView from 'container/TracesExplorer/ListView';
import { defaultSelectedColumns } from 'container/TracesExplorer/ListView/configs';
import QuerySection from 'container/TracesExplorer/QuerySection';
import TableView from 'container/TracesExplorer/TableView';
import TracesView from 'container/TracesExplorer/TracesView';
import { useGetPanelTypesQueryParam } from 'hooks/queryBuilder/useGetPanelTypesQueryParam';
import { useGetCurrentQuery } from 'hooks/queryBuilder/useGetCurrentQuery';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useShareBuilderUrl } from 'hooks/queryBuilder/useShareBuilderUrl';
import {
	ICurrentQueryData,
	useHandleExplorerTabChange,
} from 'hooks/useHandleExplorerTabChange';
import { useIsAIAssistantEnabled } from 'hooks/useIsAIAssistantEnabled';
import { isEmpty } from 'lodash-es';
import ErrorBoundaryFallback from 'pages/ErrorBoundaryFallback/ErrorBoundaryFallback';
import { ExplorerViews } from 'pages/LogsExplorer/utils';
import { TOOLBAR_VIEWS } from 'pages/TracesExplorer/constants';
import { Warning } from 'types/api';
import { Query } from 'types/api/queryBuilder/queryBuilderData';
import { DataSource } from 'types/common/queryBuilder';
import {
	explorerViewToPanelType,
	getExplorerViewFromUrl,
} from 'utils/explorerUtils';

import {
	tracesAddFilterAction,
	tracesChangeViewAction,
	tracesRunQueryAction,
	tracesSaveViewAction,
} from './aiActions';
import TimeSeriesView from './TimeSeriesView';

import styles from './TracesExplorer.module.scss';

import './TracesExplorer.styles.scss';

function TracesExplorer(): JSX.Element {
	const {
		panelType,
		updateAllQueriesOperators,
		handleRunQuery,
		stagedQuery,
		handleSetConfig,
		handleSetQueryData,
		redirectWithQueryBuilderData,
	} = useQueryBuilder();
	const getCurrentQuery = useGetCurrentQuery();
	useExplorerAssistantContext(SavedviewtypesSourceDTO.traces);

	const isAIAssistantEnabled = useIsAIAssistantEnabled();

	const { options } = useOptionsMenu({
		storageKey: LOCALSTORAGE.TRACES_LIST_OPTIONS,
		sourcePage: SavedviewtypesSourceDTO.traces,
		aggregateOperator: 'noop',
		initialOptions: {
			selectColumns: defaultSelectedColumns,
		},
	});

	const [searchParams] = useAppSearchParams();
	const queryClient = useQueryClient();
	const listQueryKeyRef = useRef<any>(undefined);

	// Get panel type from URL
	const panelTypesFromUrl = useGetPanelTypesQueryParam(PANEL_TYPES.LIST);
	const [isLoadingQueries, setIsLoadingQueries] = useState<boolean>(false);
	const [isCancelled, setIsCancelled] = useState(false);

	useEffect(() => {
		if (isLoadingQueries) {
			setIsCancelled(false);
		}
	}, [isLoadingQueries]);

	const handleCancelQuery = useCallback(() => {
		if (listQueryKeyRef.current) {
			queryClient.cancelQueries(listQueryKeyRef.current);
		}
		setIsCancelled(true);
		// Reset loading state — the active view unmounts when cancelled, so no
		// child will call setIsLoadingQueries(false) otherwise.
		setIsLoadingQueries(false);
	}, [queryClient]);

	const selectedView = useMemo(
		() => getExplorerViewFromUrl(searchParams, panelTypesFromUrl),
		[searchParams, panelTypesFromUrl],
	);

	const [warning, setWarning] = useState<Warning | undefined>();
	const [isOpen, setOpen] = useState<boolean>(true);

	const defaultQuery = useMemo(
		(): Query =>
			updateAllQueriesOperators(
				initialQueriesMap.traces,
				PANEL_TYPES.LIST,
				DataSource.TRACES,
			),
		[updateAllQueriesOperators],
	);

	const { handleExplorerTabChange } = useHandleExplorerTabChange();

	const quickFilterFieldApis = useSignalFieldApis();

	const handleChangeSelectedView = useCallback(
		(view: ExplorerViews, querySearchParameters?: ICurrentQueryData): void => {
			handleSetConfig(explorerViewToPanelType[view], DataSource.TRACES);

			handleExplorerTabChange(
				explorerViewToPanelType[view],
				querySearchParameters,
			);
		},
		[handleExplorerTabChange, handleSetConfig],
	);

	// ─── AI Assistant page actions (only when license feature is on) ───────────
	const aiActions = useMemo(
		() =>
			isAIAssistantEnabled
				? [
						tracesRunQueryAction({
							get currentQuery(): Query {
								return getCurrentQuery();
							},
							handleSetQueryData,
							redirectWithQueryBuilderData,
						}),
						tracesAddFilterAction({
							get currentQuery(): Query {
								return getCurrentQuery();
							},
							handleSetQueryData,
							redirectWithQueryBuilderData,
						}),
						tracesChangeViewAction({
							onChangeView: (view) => handleChangeSelectedView(view as ExplorerViews),
						}),
						tracesSaveViewAction({
							// POC stub — logs a save request; wire to real API when available
							onSaveView: async (name) => {
								// eslint-disable-next-line no-console
								console.info('[AI Assistant] Save view requested:', name);
							},
						}),
					]
				: [],
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[
			isAIAssistantEnabled,
			getCurrentQuery,
			handleSetQueryData,
			redirectWithQueryBuilderData,
			handleChangeSelectedView,
		],
	);
	usePageActions('traces-explorer', aiActions);
	// ───────────────────────────────────────────────────────────────────────────

	const exportDefaultQuery = useMemo(
		() =>
			getQueryByPanelType(
				stagedQuery || initialQueriesMap.traces,
				panelType || PANEL_TYPES.LIST,
			),
		[stagedQuery, panelType],
	);

	const exportDashboardQuery = useMemo(
		() =>
			getExportQueryData(
				exportDefaultQuery,
				getExportPanelType(panelType),
				options,
			),
		[exportDefaultQuery, panelType, options],
	);

	const explorerActions = useMemo(
		() => (
			<ExplorerActions
				query={stagedQuery ? exportDefaultQuery : null}
				dashboardQuery={stagedQuery ? exportDashboardQuery : null}
				sourcePage={ExplorerActionsSource.TRACES_EXPLORER}
			/>
		),
		[stagedQuery, exportDefaultQuery, exportDashboardQuery],
	);

	useShareBuilderUrl({ defaultValue: defaultQuery });

	const logEventCalledRef = useRef(false);

	useEffect(() => {
		if (!logEventCalledRef.current) {
			logEvent('Traces Explorer: Page visited', {});
			logEventCalledRef.current = true;
		}
	}, []);

	const isFilterApplied = useMemo(() => {
		// if any of the non-disabled queries has filters applied, return true
		const result = stagedQuery?.builder?.queryData?.filter(
			(item) => !isEmpty(item.filters?.items) && !item.disabled,
		);
		return !!result?.length;
	}, [stagedQuery]);

	return (
		<Sentry.ErrorBoundary fallback={<ErrorBoundaryFallback />}>
			<QuickFiltersLayout
				className="trace-explorer-page"
				showFilters={isOpen}
				onToggleFilters={(): void => setOpen(!isOpen)}
				savedViewProps={{ source: SavedviewtypesSourceDTO.traces }}
				quickFilterProps={{
					className: 'qf-traces-explorer',
					quickFilterSource: QuickFiltersSource.TRACES_EXPLORER,
					useFieldApis: quickFilterFieldApis,
				}}
			>
				<div className="trace-explorer">
					<div className="trace-explorer-header">
						<Toolbar
							showAutoRefresh
							leftActions={
								<LeftToolbarActions
									showFilter={isOpen}
									handleFilterVisibilityChange={(): void => setOpen(!isOpen)}
									items={TOOLBAR_VIEWS}
									selectedView={selectedView}
									onChangeSelectedView={handleChangeSelectedView}
								/>
							}
							warningElement={
								!isEmpty(warning) ? <WarningPopover warningData={warning} /> : <div />
							}
							rightActions={
								<RightToolbarActions
									onStageRunQuery={(): void => {
										setIsCancelled(false);
										handleRunQuery();
									}}
									isLoadingQueries={isLoadingQueries}
									handleCancelQuery={handleCancelQuery}
								/>
							}
						/>
					</div>
					<div className="query-section-container">
						<QuerySection />
					</div>

					<div className={styles.views}>
						{isCancelled && (
							<QueryCancelledPlaceholder subText='Click "Run Query" to load traces.' />
						)}

						{!isCancelled && selectedView === ExplorerViews.LIST && (
							<div className={styles.tableView}>
								<ListView
									isFilterApplied={isFilterApplied}
									setWarning={setWarning}
									setIsLoadingQueries={setIsLoadingQueries}
									queryKeyRef={listQueryKeyRef}
									headerActions={explorerActions}
								/>
							</div>
						)}

						{!isCancelled && selectedView === ExplorerViews.TRACE && (
							<div className={styles.tableView}>
								<TracesView
									isFilterApplied={isFilterApplied}
									setWarning={setWarning}
									setIsLoadingQueries={setIsLoadingQueries}
									queryKeyRef={listQueryKeyRef}
									headerActions={explorerActions}
								/>
							</div>
						)}

						{!isCancelled && selectedView === ExplorerViews.TIMESERIES && (
							<div className={styles.insetView}>
								<TimeSeriesView
									dataSource={DataSource.TRACES}
									isFilterApplied={isFilterApplied}
									setWarning={setWarning}
									setIsLoadingQueries={setIsLoadingQueries}
									queryKeyRef={listQueryKeyRef}
									headerActions={explorerActions}
								/>
							</div>
						)}

						{!isCancelled && selectedView === ExplorerViews.TABLE && (
							<div className={styles.insetView}>
								<TableView
									setWarning={setWarning}
									setIsLoadingQueries={setIsLoadingQueries}
									queryKeyRef={listQueryKeyRef}
									headerActions={explorerActions}
								/>
							</div>
						)}
					</div>
				</div>
			</QuickFiltersLayout>
		</Sentry.ErrorBoundary>
	);
}

export default TracesExplorer;
