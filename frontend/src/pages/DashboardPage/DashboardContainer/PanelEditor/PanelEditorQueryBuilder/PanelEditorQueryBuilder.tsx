import { EQueryType } from 'types/common/dashboard';
import {
	Fragment,
	type KeyboardEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
} from 'react';
import { Color } from '@signozhq/design-tokens';
import { Atom, Brain, Terminal } from '@signozhq/icons';
import { Tabs } from '@signozhq/ui/tabs';
import cx from 'classnames';
import PromQLIcon from 'assets/Dashboard/PromQl';
import { QueryBuilderV2 } from 'components/QueryBuilderV2/QueryBuilderV2';
import { clearPreviousQuery } from 'components/QueryBuilderV2/QueryV2/previousQuery.utils';
import TextToolTip from 'components/TextToolTip';
import ClickHouseQueryContainer from 'container/QueryBuilder/rawQueryEditors/ClickHouse';
import PromQLQueryContainer from 'container/QueryBuilder/rawQueryEditors/PromQL';
import RunQueryBtn from 'container/QueryBuilder/components/RunQueryBtn/RunQueryBtn';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { useIsAuditLogsAvailable } from 'hooks/auditLogs/useIsAuditLogsAvailable';
import { useSyncQueryBuilderFields } from 'components/QueryBuilderV2/useSyncQueryBuilderFields';
import { DATA_SOURCE_TO_SIGNAL, DataSource } from 'types/common/queryBuilder';

import {
	getQueryBuilderFields,
	getQueryTypeSignals,
	isRawRequest,
} from '../../Panels/types/panelCapabilities';
import type { RenderableQueryPanelDefinition } from '../../Panels/types/panelDefinition';
import { toPanelType } from '../../Panels/types/panelKind';

import { useQueryTypeChange } from './useQueryTypeChange';
import styles from './PanelEditorQueryBuilder.module.scss';

interface PanelEditorQueryBuilderProps {
	/** The edited kind's definition — drives supported query types, the signals the
	 *  builder may be pointed at, and how it narrows the builder's fields. */
	panelDefinition: RenderableQueryPanelDefinition;
	/** Preview fetch in flight — drives the Stage & Run button's loading/cancel state. */
	isLoadingQueries: boolean;
	/** Run the current query (Stage & Run button / ⌘↵). Always re-runs. */
	onStageRunQuery: () => void;
	/** Abort the in-flight preview fetch (the button's cancel action). */
	onCancelQuery: () => void;
	/** Optional content above the tabs (e.g. Histogram's pointer to Distribution). */
	banner?: ReactNode;
	/** Optional content pinned below the builder (e.g. the List columns editor). */
	footer?: ReactNode;
	/** Pin the tabs + Run Query row to the top of the scroll area. Off in the View modal, which shares a scroll area with its own header. */
	stickyHeader?: boolean;
}

/**
 * Builder UI for the V2 panel editor's left pane: queryType tabs (Query Builder /
 * ClickHouse / PromQL) plus the Stage & Run button, all reading/writing the global
 * `QueryBuilderProvider`. `usePanelEditorQuerySync` owns the panel↔provider sync.
 */
function PanelEditorQueryBuilder({
	panelDefinition,
	isLoadingQueries,
	onStageRunQuery,
	onCancelQuery,
	banner,
	footer,
	stickyHeader = true,
}: PanelEditorQueryBuilderProps): JSX.Element {
	// The shared QueryBuilderV2 provider still speaks the legacy PANEL_TYPES; what the
	// builder offers for this kind comes from the kind's own declaration.
	const panelType = toPanelType(panelDefinition.kind);
	const onChangeQueryType = useQueryTypeChange({
		panelType,
		supportedQueryTypesKindMap: panelDefinition.supportedQueryTypesKindMap,
	});
	// Raw rows: the builder drops its aggregation controls, and with them the trace
	// operator that combines aggregated trace queries (V1 parity).
	const isRawQuery = isRawRequest(panelDefinition.queryCapabilities);
	const { currentQuery } = useQueryBuilder();
	// Every query of a panel shares a signal, so the first one speaks for all.
	const signal = currentQuery.builder.queryData[0]?.dataSource;
	const queryBuilderFields = useMemo(
		() =>
			getQueryBuilderFields(
				panelDefinition,
				signal ? DATA_SOURCE_TO_SIGNAL[signal] : undefined,
			),
		[panelDefinition, signal],
	);
	const isDarkMode = useIsDarkMode();
	const isAuditLogsAvailable = useIsAuditLogsAvailable();
	useSyncQueryBuilderFields(panelDefinition.syncedQueryBuilderFields);

	// Cleared here, not in QueryBuilderV2: builder panes unmount on every tab switch.
	useEffect(() => {
		clearPreviousQuery();
		return (): void => {
			clearPreviousQuery();
		};
	}, []);

	// ⌘↵ / Ctrl+↵ stages and runs the query. Handled locally because the global
	// hotkeys provider ignores keydowns from inputs / the query editor, and on the
	// capture phase so it still fires for fields that stop bubbling (filter search,
	// CodeMirror).
	const handleKeyDownCapture = useCallback(
		(event: KeyboardEvent<HTMLDivElement>): void => {
			if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
				event.preventDefault();
				onStageRunQuery();
			}
		},
		[onStageRunQuery],
	);

	const { items, panels } = useMemo(() => {
		const queryTypeComponents: Record<
			EQueryType,
			{ icon: ReactNode; label: string; component: ReactNode }
		> = {
			[EQueryType.QUERY_BUILDER]: {
				icon: <Atom size={14} />,
				label: 'Query Builder',
				component: (
					<div className="query-builder-v2-container">
						<QueryBuilderV2
							panelType={panelType}
							fieldsConfig={queryBuilderFields}
							allowedDataSources={getQueryTypeSignals(
								panelDefinition.supportedQueryTypesKindMap,
								EQueryType.QUERY_BUILDER,
							)}
							showTraceOperator={!isRawQuery}
							isRawQuery={isRawQuery}
							signalSourceChangeEnabled
							logsSourceChangeEnabled={isAuditLogsAvailable}
							savePreviousQuery
						/>
					</div>
				),
			},
			[EQueryType.CLICKHOUSE]: {
				icon: <Terminal size={14} />,
				label: 'ClickHouse Query',
				component: <ClickHouseQueryContainer />,
			},
			[EQueryType.PROM]: {
				icon: (
					<PromQLIcon
						fillColor={isDarkMode ? Color.BG_VANILLA_200 : Color.BG_INK_300}
					/>
				),
				label: 'PromQL',
				component: <PromQLQueryContainer />,
			},
			[EQueryType.AI_QUERY_BUILDER]: {
				icon: <Brain size={14} />,
				label: 'AI Query Builder',
				component: (
					<div className="query-builder-v2-container">
						<QueryBuilderV2
							panelType={panelType}
							fieldsConfig={panelDefinition.queryBuilderFields}
							showTraceOperator={false}
							isRawQuery={isRawQuery}
							config={{
								initialDataSource: DataSource.TRACES,
								queryVariant: 'static',
							}}
							savePreviousQuery
						/>
					</div>
				),
			},
		};

		const modes = Object.keys(
			panelDefinition.supportedQueryTypesKindMap,
		) as EQueryType[];

		return {
			items: modes.map((queryType) => ({
				key: queryType,
				label: queryTypeComponents[queryType].label,
				prefixIcon: queryTypeComponents[queryType].icon,
				testId: `query-type-tab-${queryType}`,
				children: null,
			})),
			panels: queryTypeComponents,
		};
	}, [
		panelDefinition,
		queryBuilderFields,
		panelType,
		isDarkMode,
		isRawQuery,
		isAuditLogsAvailable,
	]);

	return (
		<div
			className={cx(styles.container, { [styles.unclipped]: !stickyHeader })}
			data-testid="panel-editor-v2-query-builder"
			onKeyDownCapture={handleKeyDownCapture}
			role="presentation"
		>
			<div className={styles.scrollArea}>
				{banner}
				{/* The bar sits in its own box so it can be pinned while the query scrolls. */}
				<div className={cx(styles.tabBar, { [styles.stickyNav]: stickyHeader })}>
					<Tabs
						variant="secondary"
						orientation="horizontal"
						alignment="start"
						noTabContentPadding
						value={currentQuery.queryType}
						onChange={(key): void => {
							const next = items.find((item) => item.key === key);
							if (next) {
								onChangeQueryType(next.key);
							}
						}}
						tabBarEndContent={
							<span className={styles.runQueryBtnContainer}>
								<TextToolTip text="This will temporarily save the current query and graph state. This will persist across tab change" />
								<RunQueryBtn
									label="Run Query"
									testId="panel-editor-v2-run-query"
									onStageRunQuery={onStageRunQuery}
									isLoadingQueries={isLoadingQueries}
									handleCancelQuery={onCancelQuery}
								/>
							</span>
						}
						items={items}
					/>
				</div>
				{/* One pane at a time: QB wants a null data source and AI pins traces, so both mounted overwrite each other's provider config in a loop. */}
				<Fragment key={currentQuery.queryType}>
					{items.some((item) => item.key === currentQuery.queryType) &&
						panels[currentQuery.queryType].component}
				</Fragment>
			</div>
			{footer}
		</div>
	);
}

export default PanelEditorQueryBuilder;
