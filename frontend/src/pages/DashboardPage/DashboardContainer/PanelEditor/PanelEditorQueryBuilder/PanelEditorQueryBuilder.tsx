import { EQueryType } from 'types/common/dashboard';
import {
	type KeyboardEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
} from 'react';
import { Color } from '@signozhq/design-tokens';
import { Atom, Brain, Terminal } from '@signozhq/icons';
import { Tabs } from 'antd';
import cx from 'classnames';
import { Typography } from '@signozhq/ui/typography';
import PromQLIcon from 'assets/Dashboard/PromQl';
import { QueryBuilderV2 } from 'components/QueryBuilderV2/QueryBuilderV2';
import { clearPreviousQuery } from 'components/QueryBuilderV2/QueryV2/previousQuery.utils';
import { QueryBuilderField } from 'components/QueryBuilderV2/queryBuilderFields.types';
import { resolveQueryBuilderField } from 'components/QueryBuilderV2/queryBuilderFields.utils';
import TextToolTip from 'components/TextToolTip';
import ClickHouseQueryContainer from 'container/QueryBuilder/rawQueryEditors/ClickHouse';
import PromQLQueryContainer from 'container/QueryBuilder/rawQueryEditors/PromQL';
import RunQueryBtn from 'container/QueryBuilder/components/RunQueryBtn/RunQueryBtn';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { useSyncQueryBuilderFields } from 'components/QueryBuilderV2/useSyncQueryBuilderFields';
import { DATA_SOURCE_TO_SIGNAL, DataSource } from 'types/common/queryBuilder';

import {
	getQueryBuilderFields,
	getQueryTypeSignals,
	isRawRequest,
} from '../../Panels/types/panelCapabilities';
import type { RenderableQueryPanelDefinition } from '../../Panels/types/panelDefinition';
import { toPanelType } from '../../Panels/types/panelKind';
import { isBuilderQueryType } from 'lib/query/builderSlot';

import { withSingleBucketQuery } from '../utils/bucketQuery';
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
	const { currentQuery, redirectWithQueryBuilderData } = useQueryBuilder();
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
	const { isCloudUser, isEnterpriseSelfHostedUser } = useGetTenantLicense();
	const isAuditLogsEnabled = isCloudUser || isEnterpriseSelfHostedUser;
	useSyncQueryBuilderFields(panelDefinition.syncedQueryBuilderFields);

	// A signal switch can hide the extra queries the panel held under its old signal;
	// the request would still carry them, so the stored builder keeps one.
	const hidesAdditionalQueries = resolveQueryBuilderField(
		QueryBuilderField.AdditionalQueries,
		queryBuilderFields,
	).hidden;

	useEffect(() => {
		const { queryData, queryFormulas } = currentQuery.builder;
		if (
			!hidesAdditionalQueries ||
			(queryData.length <= 1 && queryFormulas.length === 0)
		) {
			return;
		}
		redirectWithQueryBuilderData({
			...currentQuery,
			builder: withSingleBucketQuery(currentQuery.builder),
		});
	}, [hidesAdditionalQueries, currentQuery, redirectWithQueryBuilderData]);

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

	const items = useMemo(() => {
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
							logsSourceChangeEnabled={isAuditLogsEnabled}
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

		return modes.map((queryType) => ({
			key: queryType,
			label: (
				<div
					className={styles.queryTypeTab}
					data-testid={`query-type-tab-${queryType}`}
				>
					{queryTypeComponents[queryType].icon}
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						{queryTypeComponents[queryType].label}
					</Typography>
				</div>
			),
			children: queryTypeComponents[queryType].component,
			// QB wants a null data source and AI pins traces: both mounted, they overwrite each other's provider config in a loop.
			destroyInactiveTabPane: isBuilderQueryType(queryType),
		}));
	}, [
		panelDefinition,
		queryBuilderFields,
		panelType,
		isDarkMode,
		isRawQuery,
		isAuditLogsEnabled,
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
				<Tabs
					type="card"
					className={cx(styles.tabsContainer, {
						[styles.stickyNav]: stickyHeader,
					})}
					activeKey={currentQuery.queryType}
					onChange={(key): void => onChangeQueryType(key as EQueryType)}
					tabBarExtraContent={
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
			{footer}
		</div>
	);
}

export default PanelEditorQueryBuilder;
