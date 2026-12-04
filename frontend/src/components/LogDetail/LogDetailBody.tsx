import { useCallback, useMemo, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { Tooltip } from 'antd';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import LogStateIndicator from 'components/Logs/LogStateIndicator/LogStateIndicator';
import OverlayScrollbar from 'components/OverlayScrollbar/OverlayScrollbar';
import QuerySearch from 'components/QueryBuilderV2/QueryV2/QuerySearch/QuerySearch';
import { convertExpressionToFilters } from 'components/QueryBuilderV2/utils';
import { LOCALSTORAGE } from 'constants/localStorage';
import ContextView from 'container/LogDetailedView/ContextView/ContextView';
import InfraMetrics from 'container/LogDetailedView/InfraMetrics/InfraMetrics';
import Overview from 'container/LogDetailedView/Overview';
import {
	getSanitizedLogBody,
	removeEscapeCharacters,
} from 'container/LogDetailedView/utils';
import useInitialQuery from 'container/LogsExplorerContext/useInitialQuery';
import { useOptionsMenu } from 'container/OptionsMenu';
import { FontSize } from 'container/OptionsMenu/types';
import { useArrowKeyNavigation } from 'container/TracesExplorer/SpanDrawer/useArrowKeyNavigation';
import { useCloseOnOutsideClick } from 'hooks/logs/useCloseOnOutsideClick';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { getBodyMessage } from 'lib/logs/logBody';
import { cloneDeep } from 'lodash-es';
import { Filter, Histogram, Table, TextSelect } from '@signozhq/icons';
import { Query, TagFilter } from 'types/api/queryBuilder/queryBuilderData';
import { DataSource, StringOperators } from 'types/common/queryBuilder';

import { RESOURCE_KEYS, VIEW_TYPES, VIEWS } from './constants';
import { LogDetailBodyProps } from './LogDetail.interfaces';
import { LogNavigationHint } from './LogNavigationHint/LogNavigationHint';
import LogHighlights from './LogHighlights/LogHighlights';

/* eslint-disable-next-line sonarjs/cognitive-complexity */
function LogDetailBody({
	log,
	onClose,
	selectedTab = VIEW_TYPES.OVERVIEW,
	isListViewPanel = false,
	handleChangeSelectedView,
	onApplyLogFilter,
	onPrev,
	onNext,
}: LogDetailBodyProps): JSX.Element {
	const initialContextQuery = useInitialQuery(log);
	const [contextQuery, setContextQuery] = useState<Query | undefined>(
		initialContextQuery,
	);
	const [selectedView, setSelectedView] = useState<VIEWS>(selectedTab);

	const [isFilterVisible, setIsFilterVisible] = useState<boolean>(false);

	const [filters, setFilters] = useState<TagFilter | null>(null);
	const [isEdit, setIsEdit] = useState<boolean>(false);
	const { stagedQuery } = useQueryBuilder();

	useCloseOnOutsideClick(true, onClose);

	// Only listen in the OVERVIEW tab so we don't hijack arrow keys from the
	// JSON editor / context view.
	useArrowKeyNavigation({
		enabled: selectedView === VIEW_TYPES.OVERVIEW,
		onPrev,
		onNext,
	});

	const listQuery = useMemo(() => {
		if (!stagedQuery || stagedQuery.builder.queryData.length < 1) {
			return null;
		}

		return stagedQuery.builder.queryData.find((item) => !item.disabled) || null;
	}, [stagedQuery]);

	const { options } = useOptionsMenu({
		storageKey: LOCALSTORAGE.LOGS_LIST_OPTIONS,
		sourcePage: SavedviewtypesSourceDTO.logs,
		aggregateOperator: listQuery?.aggregateOperator || StringOperators.NOOP,
	});

	const handleModeChange = (value: string): void => {
		setSelectedView(value as VIEWS);
		setIsEdit(false);
		setIsFilterVisible(false);
	};

	const handleFilterVisible = (): void => {
		setIsFilterVisible(!isFilterVisible);
		setIsEdit(!isEdit);
	};

	const logBody = useMemo(() => getBodyMessage(log?.body), [log?.body]);

	const htmlBody = useMemo(
		() => ({
			__html: getSanitizedLogBody(logBody || '', { shouldEscapeHtml: true }),
		}),
		[logBody],
	);

	const handleQueryExpressionChange = useCallback(
		(value: string, queryIndex: number) => {
			// update the query at the given index
			setContextQuery((prev) => {
				if (!prev) {
					return prev;
				}

				return {
					...prev,
					builder: {
						...prev.builder,
						queryData: prev.builder.queryData.map((query, idx) =>
							idx === queryIndex
								? {
										...query,
										filter: {
											...query.filter,
											expression: value,
										},
									}
								: query,
						),
					},
				};
			});
		},
		[],
	);

	const handleRunQuery = (expression: string): void => {
		let updatedContextQuery = cloneDeep(contextQuery);

		if (!updatedContextQuery || !updatedContextQuery.builder) {
			return;
		}

		const newFilters: TagFilter = {
			items: expression ? convertExpressionToFilters(expression) : [],
			op: 'AND',
		};

		updatedContextQuery = {
			...updatedContextQuery,
			builder: {
				...updatedContextQuery?.builder,
				queryData: updatedContextQuery?.builder.queryData.map((queryData) => ({
					...queryData,
					filter: {
						...queryData.filter,
						expression,
					},
					filters: {
						...queryData.filters,
						...newFilters,
						op: queryData.filters?.op ?? 'AND',
					},
				})),
			},
		};

		setContextQuery(updatedContextQuery);

		if (newFilters) {
			setFilters(newFilters);
		}
	};

	return (
		<OverlayScrollbar style={{ height: '100%' }}>
			<div className="log-detail-drawer__content">
				<div className="log-detail-drawer__log">
					<LogStateIndicator
						severityText={log.severity_text}
						severityNumber={log.severity_number}
						fontSize={options?.fontSize ?? FontSize.MEDIUM}
					/>
					<Tooltip
						title={removeEscapeCharacters(logBody)}
						placement="left"
						mouseLeaveDelay={0}
					>
						<div
							className="log-body"
							data-testid="log-detail-body"
							dangerouslySetInnerHTML={htmlBody}
						/>
					</Tooltip>

					<div className="log-overflow-shadow">&nbsp;</div>
				</div>

				<LogHighlights log={log} />

				<div className="log-detail-drawer__section-divider" />

				<div className="tabs-and-search">
					<ToggleGroup
						variant="outlined"
						color="secondary"
						size="sm"
						type="single"
						testId="log-detail-views-tabs"
						onChange={handleModeChange}
						value={selectedView}
						items={[
							{
								value: VIEW_TYPES.OVERVIEW,
								label: (
									<div className="view-title">
										<Table size={14} />
										Overview
									</div>
								),
							},
							{
								value: VIEW_TYPES.CONTEXT,
								label: (
									<div className="view-title">
										<TextSelect size={14} />
										Context
									</div>
								),
							},
							{
								value: VIEW_TYPES.INFRAMETRICS,
								label: (
									<div className="view-title">
										<Histogram size="md" />
										Metrics
									</div>
								),
							},
						]}
					/>

					<div className="log-detail-drawer__actions">
						{selectedView === VIEW_TYPES.CONTEXT && (
							<Tooltip
								title="Show Filters"
								placement="topLeft"
								aria-label="Show Filters"
								mouseLeaveDelay={0}
							>
								<Button
									variant="link"
									color="secondary"
									size="sm"
									icon
									aria-label="Show Filters"
									onClick={handleFilterVisible}
								>
									<Filter size="lg" />
								</Button>
							</Tooltip>
						)}
					</div>
				</div>
				{isFilterVisible && contextQuery?.builder.queryData[0] && (
					<div className="log-detail-drawer-query-container">
						<QuerySearch
							onChange={(value): void => handleQueryExpressionChange(value, 0)}
							dataSource={DataSource.LOGS}
							queryData={contextQuery?.builder.queryData[0]}
							onRun={handleRunQuery}
						/>
					</div>
				)}

				{selectedView === VIEW_TYPES.OVERVIEW && (
					<Overview
						logData={log}
						isListViewPanel={isListViewPanel}
						handleChangeSelectedView={handleChangeSelectedView}
						onApplyLogFilter={onApplyLogFilter}
					/>
				)}
				{selectedView === VIEW_TYPES.CONTEXT && (
					<ContextView
						log={log}
						filters={filters}
						contextQuery={contextQuery}
						isEdit={isEdit}
					/>
				)}
				{selectedView === VIEW_TYPES.INFRAMETRICS && (
					<InfraMetrics
						clusterName={log.resources_string?.[RESOURCE_KEYS.CLUSTER_NAME] || ''}
						podName={log.resources_string?.[RESOURCE_KEYS.POD_NAME] || ''}
						nodeName={log.resources_string?.[RESOURCE_KEYS.NODE_NAME] || ''}
						hostName={log.resources_string?.[RESOURCE_KEYS.HOST_NAME] || ''}
						timestamp={log.timestamp.toString()}
						dataSource={DataSource.LOGS}
					/>
				)}

				{selectedView === VIEW_TYPES.OVERVIEW && (
					<div className="log-detail-drawer__footer-hint">
						<LogNavigationHint />
					</div>
				)}
			</div>
		</OverlayScrollbar>
	);
}

export default LogDetailBody;
