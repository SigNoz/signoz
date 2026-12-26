import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import * as Sentry from '@sentry/react';
import getLocalStorageKey from 'api/browser/localstorage/get';
import setLocalStorageApi from 'api/browser/localstorage/set';
import QueryCancelledPlaceholder from 'components/QueryCancelledPlaceholder';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import QuickFiltersLayout from 'components/QuickFilters/QuickFiltersLayout/QuickFiltersLayout';
import { useSignalFieldApis } from 'components/QuickFilters/hooks/useSignalFieldApis';
import { QuickFiltersSource } from 'components/QuickFilters/types';
import WarningPopover from 'components/WarningPopover/WarningPopover';
import { LOCALSTORAGE } from 'constants/localStorage';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useExplorerAssistantContext } from 'container/AIAssistant/pageContext/hooks/useExplorerAssistantContext';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { usePageActions } from 'container/AIAssistant/pageActions/usePageActions';
import LogExplorerQuerySection from 'container/LogExplorerQuerySection';
import LogsExplorerViewsContainer from 'container/LogsExplorerViews';
import LeftToolbarActions from 'container/QueryBuilder/components/ToolbarActions/LeftToolbarActions';
import RightToolbarActions from 'container/QueryBuilder/components/ToolbarActions/RightToolbarActions';
import Toolbar from 'container/Toolbar/Toolbar';
import { useGetPanelTypesQueryParam } from 'hooks/queryBuilder/useGetPanelTypesQueryParam';
import { useGetCurrentQuery } from 'hooks/queryBuilder/useGetCurrentQuery';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import {
	ICurrentQueryData,
	useHandleExplorerTabChange,
} from 'hooks/useHandleExplorerTabChange';
import { useIsAIAssistantEnabled } from 'hooks/useIsAIAssistantEnabled';
import { defaultTo, isEmpty, isNull } from 'lodash-es';
import ErrorBoundaryFallback from 'pages/ErrorBoundaryFallback/ErrorBoundaryFallback';
import { EventSourceProvider } from 'providers/EventSource';
import { Warning } from 'types/api';
import { Query } from 'types/api/queryBuilder/queryBuilderData';
import { DataSource } from 'types/common/queryBuilder';
import {
	explorerViewToPanelType,
	panelTypeToExplorerView,
} from 'utils/explorerUtils';

import {
	logsAddFilterAction,
	logsChangeViewAction,
	logsRunQueryAction,
	logsSaveViewAction,
} from './aiActions';
import { ExplorerViews } from './utils';

import './LogsExplorer.styles.scss';

function LogsExplorer(): JSX.Element {
	const [showLiveLogs, setShowLiveLogs] = useState<boolean>(false);
	useAssistantContext({ isLiveMode: showLiveLogs });

	// Get panel type from URL
	const panelTypesFromUrl = useGetPanelTypesQueryParam(PANEL_TYPES.LIST);

	const selectedView = panelTypeToExplorerView[panelTypesFromUrl];

	useEffect(() => {
		if (selectedView !== ExplorerViews.LIST) {
			setShowLiveLogs(false);
		}
	}, [selectedView]);

	const [showFilters, setShowFilters] = useState<boolean>(() => {
		const localStorageValue = getLocalStorageKey(
			LOCALSTORAGE.SHOW_LOGS_QUICK_FILTERS,
		);
		if (!isNull(localStorageValue)) {
			return localStorageValue === 'true';
		}
		return true;
	});

	const {
		handleRunQuery,
		handleSetConfig,
		handleSetQueryData,
		redirectWithQueryBuilderData,
	} = useQueryBuilder();
	const getCurrentQuery = useGetCurrentQuery();
	useExplorerAssistantContext(SavedviewtypesSourceDTO.logs, {
		enabled: !showLiveLogs,
	});

	const { handleExplorerTabChange } = useHandleExplorerTabChange();

	const quickFilterFieldApis = useSignalFieldApis();

	const isAIAssistantEnabled = useIsAIAssistantEnabled();

	const listQueryKeyRef = useRef<any>(undefined);

	const chartQueryKeyRef = useRef<any>(undefined);

	const [isLoadingQueries, setIsLoadingQueries] = useState<boolean>(false);
	const [isCancelled, setIsCancelled] = useState(false);

	useEffect(() => {
		if (isLoadingQueries) {
			setIsCancelled(false);
		}
	}, [isLoadingQueries]);

	const queryClient = useQueryClient();
	const handleCancelQuery = useCallback(() => {
		if (listQueryKeyRef.current) {
			queryClient.cancelQueries(listQueryKeyRef.current);
		}
		if (chartQueryKeyRef.current) {
			queryClient.cancelQueries(chartQueryKeyRef.current);
		}
		setIsCancelled(true);
		// Reset loading state — the views container unmounts when cancelled, so
		// no child will call setIsLoadingQueries(false) otherwise.
		setIsLoadingQueries(false);
	}, [queryClient]);

	const [warning, setWarning] = useState<Warning | undefined>();

	const handleChangeSelectedView = useCallback(
		(view: ExplorerViews, querySearchParameters?: ICurrentQueryData): void => {
			const nextPanelType = defaultTo(
				explorerViewToPanelType[view],
				PANEL_TYPES.LIST,
			);

			handleSetConfig(nextPanelType, DataSource.LOGS);

			handleExplorerTabChange(nextPanelType, querySearchParameters);
		},
		[handleSetConfig, handleExplorerTabChange],
	);

	// ─── AI Assistant page actions (only when license feature is on) ───────────
	const aiActions = useMemo(
		() =>
			isAIAssistantEnabled
				? [
						logsRunQueryAction({
							get currentQuery(): Query {
								return getCurrentQuery();
							},
							handleSetQueryData,
							redirectWithQueryBuilderData,
						}),
						logsAddFilterAction({
							get currentQuery(): Query {
								return getCurrentQuery();
							},
							handleSetQueryData,
							redirectWithQueryBuilderData,
						}),
						logsChangeViewAction({
							onChangeView: (view) => handleChangeSelectedView(view as ExplorerViews),
						}),
						logsSaveViewAction({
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
	usePageActions('logs-explorer', aiActions);
	// ───────────────────────────────────────────────────────────────────────────

	const handleFilterVisibilityChange = (): void => {
		setLocalStorageApi(
			LOCALSTORAGE.SHOW_LOGS_QUICK_FILTERS,
			String(!showFilters),
		);
		setShowFilters((prev) => !prev);
	};

	const toolbarViews = useMemo(
		() => ({
			list: {
				name: 'list',
				label: 'List',
				show: true,
				key: 'list',
			},
			timeseries: {
				name: 'timeseries',
				label: 'Timeseries',
				disabled: false,
				show: true,
				key: 'timeseries',
			},
			trace: {
				name: 'trace',
				label: 'Trace',
				disabled: false,
				show: false,
				key: 'trace',
			},
			table: {
				name: 'table',
				label: 'Table',
				disabled: false,
				show: true,
				key: 'table',
			},
			clickhouse: {
				name: 'clickhouse',
				label: 'Clickhouse',
				disabled: false,
				show: false,
				key: 'clickhouse',
			},
		}),
		[],
	);

	const handleShowLiveLogs = useCallback(() => {
		setShowLiveLogs(true);
	}, []);

	const handleExitLiveLogs = useCallback(() => {
		setShowLiveLogs(false);
	}, []);

	return (
		<Sentry.ErrorBoundary fallback={<ErrorBoundaryFallback />}>
			<EventSourceProvider>
				<QuickFiltersLayout
					className="logs-module-page"
					showFilters={showFilters}
					onToggleFilters={handleFilterVisibilityChange}
					savedViewProps={{ source: SavedviewtypesSourceDTO.logs }}
					quickFilterProps={{
						className: 'qf-logs-explorer',
						quickFilterSource: QuickFiltersSource.LOGS_EXPLORER,
						useFieldApis: quickFilterFieldApis,
					}}
				>
					<section className="log-module-right-section">
						<Toolbar
							showAutoRefresh={false}
							leftActions={
								<LeftToolbarActions
									showFilter={showFilters}
									handleFilterVisibilityChange={handleFilterVisibilityChange}
									items={toolbarViews}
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
									showLiveLogs={showLiveLogs}
								/>
							}
							showLiveLogs={showLiveLogs}
							onGoLive={handleShowLiveLogs}
							onExitLiveLogs={handleExitLiveLogs}
						/>

						<div className="log-explorer-query-container">
							<div>
								<LogExplorerQuerySection selectedView={selectedView} />
							</div>
							<div className="logs-explorer-views">
								{isCancelled ? (
									<QueryCancelledPlaceholder subText='Click "Run Query" to load logs.' />
								) : (
									<LogsExplorerViewsContainer
										listQueryKeyRef={listQueryKeyRef}
										chartQueryKeyRef={chartQueryKeyRef}
										setIsLoadingQueries={setIsLoadingQueries}
										setWarning={setWarning}
										showLiveLogs={showLiveLogs}
										handleChangeSelectedView={handleChangeSelectedView}
									/>
								)}
							</div>
						</div>
					</section>
				</QuickFiltersLayout>
			</EventSourceProvider>
		</Sentry.ErrorBoundary>
	);
}

export default LogsExplorer;
