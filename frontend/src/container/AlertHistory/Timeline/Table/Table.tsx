import { useCallback, useMemo } from 'react';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Button } from '@signozhq/ui/button';
import { ChevronLeft, ChevronRight } from '@signozhq/icons';
import logEvent from 'api/common/logEvent';
import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import TanStackTable from 'components/TanStackTableView';
import ErrorContent from 'components/ErrorModal/components/ErrorContent';
import {
	QuerySearchV2Provider,
	useExpression,
	useInputExpression,
	useQuerySearchOnChange,
	useQuerySearchOnRun,
} from 'components/QueryBuilderV2';
import QuerySearch from 'components/QueryBuilderV2/QueryV2/QuerySearch/QuerySearch';
import { initialQueryBuilderFormValuesMap } from 'constants/queryBuilder';
import RunQueryBtn from 'container/QueryBuilder/components/RunQueryBtn/RunQueryBtn';
import {
	useGetAlertRuleDetailsTimelineTable,
	useTimelineTable,
} from 'pages/AlertDetails/hooks';
import Empty from 'periscope/components/Empty/Empty';
import { labelsArrayToObject } from 'container/AlertHistory/utils/labelAdapters';
import { useTimezone } from 'providers/Timezone';
import { AlertRuleTimelineTableResponse } from 'types/api/alerts/def';
import { DataSource } from 'types/common/queryBuilder';

import { useAlertHistoryAssistantContext } from './useAlertHistoryAssistantContext';
import { useAlertHistoryFilterSuggestions } from './useAlertHistoryFilterSuggestions';
import { timelineTableColumns } from './useTimelineTable';

import './Table.styles.scss';

export const ALERT_HISTORY_EXPRESSION_KEY = 'alertHistoryExpression';

function TimelineTableContent(): JSX.Element {
	const expression = useExpression();
	const inputExpression = useInputExpression();
	const querySearchOnChange = useQuerySearchOnChange();
	const querySearchOnRun = useQuerySearchOnRun();

	const {
		isLoading,
		isRefetching,
		isError,
		data,
		error,
		ruleId,
		refetch,
		cancel,
		queryParams,
	} = useGetAlertRuleDetailsTimelineTable({ filterExpression: expression });
	useAlertHistoryAssistantContext(queryParams);

	const apiError = useMemo(() => convertToApiError(error), [error]);

	const { hardcodedAttributeKeys, valueSuggestionsOverride, isLoadingKeys } =
		useAlertHistoryFilterSuggestions(ruleId ?? null);

	const { timelineData, totalItems, nextCursor } = useMemo(() => {
		const response = data?.data;
		const items: AlertRuleTimelineTableResponse[] | undefined =
			response?.items?.map((item) => {
				return {
					ruleID: item.ruleId,
					ruleName: item.ruleName,
					overallState: item.overallState as string,
					overallStateChanged: item.overallStateChanged,
					state: item.state as string,
					stateChanged: item.stateChanged,
					unixMilli: item.unixMilli,
					fingerprint: item.fingerprint,
					value: item.value,
					labels: labelsArrayToObject(item.labels),
					relatedLogsLink: item.relatedLogsLink,
					relatedAuditLogsLink: item.relatedAuditLogsLink,
					relatedTracesLink: item.relatedTracesLink,
					relatedAITracesLink: item.relatedAITracesLink,
				};
			});

		return {
			timelineData: items,
			totalItems: response?.total ?? 0,
			nextCursor: response?.nextCursor,
		};
	}, [data?.data]);

	const {
		paginationConfig,
		onSortChange,
		handleNextPage,
		handlePrevPage,
		hasNextPage,
		hasPrevPage,
	} = useTimelineTable({
		totalItems: totalItems ?? 0,
		nextCursor,
	});

	const { formatTimezoneAdjustedTimestamp } = useTimezone();

	const handleRunQuery = useCallback(
		(updatedExpression?: string): void => {
			const nextExpression = updatedExpression ?? inputExpression;
			querySearchOnRun(nextExpression);

			if (nextExpression === expression) {
				refetch();
			}
		},
		[querySearchOnRun, refetch, inputExpression, expression],
	);

	const queryData = useMemo(
		() => ({
			...initialQueryBuilderFormValuesMap.logs,
			queryName: 'A',
			dataSource: DataSource.LOGS,
			filter: { expression },
			expression,
		}),
		[expression],
	);

	const columns = useMemo(
		() => timelineTableColumns({ formatTimezoneAdjustedTimestamp }),
		[formatTimezoneAdjustedTimestamp],
	);

	const handleRowClick = useCallback(
		(record: AlertRuleTimelineTableResponse): void => {
			void logEvent('Alert history: Timeline table row: Clicked', {
				ruleId: record.ruleID,
				labels: record.labels,
			});
		},
		[],
	);

	const total = totalItems ?? 0;
	const currentPage = paginationConfig.current;
	const { pageSize } = paginationConfig;

	return (
		<div className="timeline-table" data-testid="timeline-table">
			{/* If we don't wait to have the keys, the QuerySearch will not render them at first usage */}
			{!isLoadingKeys && hardcodedAttributeKeys ? (
				<div className="timeline-table__filter">
					<div className="timeline-table__filter-row">
						<div
							className="timeline-table__filter-search"
							data-testid="timeline-filter-search"
						>
							<QuerySearch
								onChange={querySearchOnChange}
								queryData={queryData}
								dataSource={DataSource.LOGS}
								onRun={handleRunQuery}
								hardcodedAttributeKeys={hardcodedAttributeKeys}
								valueSuggestionsOverride={valueSuggestionsOverride}
							/>
						</div>
						<RunQueryBtn
							isLoadingQueries={isLoading || isRefetching}
							onStageRunQuery={(): void => handleRunQuery()}
							handleCancelQuery={cancel}
						/>
					</div>
				</div>
			) : (
				<div className="timeline-table__filter timeline-table__filter--loading">
					<div className="timeline-table__filter--loading-skeleton">
						<Skeleton.Input size="md" active testId="timeline-filter-skeleton" />
					</div>
				</div>
			)}
			<TanStackTable<AlertRuleTimelineTableResponse>
				className="timeline-table__table"
				columns={columns}
				data={timelineData ?? []}
				isLoading={isLoading || isRefetching}
				getRowKey={(row): string =>
					`${row.fingerprint}-${row.value}-${row.unixMilli}`
				}
				getRowTestId={(): string => 'timeline-row'}
				onRowClick={handleRowClick}
				onSort={onSortChange}
				disableVirtualScroll
				emptyContent={
					isError && apiError ? (
						<div className="timeline-table__error" data-testid="timeline-error">
							<ErrorContent error={apiError} />
						</div>
					) : (
						<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No data" />
					)
				}
			/>
			<div className="timeline-table__pagination">
				<div
					className="timeline-table__pagination-info"
					data-testid="timeline-footer-range"
				>
					{paginationConfig.showTotal(total, [
						total === 0 ? 0 : (currentPage - 1) * pageSize + 1,
						Math.min(currentPage * pageSize, total),
					])}
				</div>
				<div className="pagination-controls">
					<Button
						icon
						variant="ghost"
						color="secondary"
						size="sm"
						disabled={!hasPrevPage}
						disabledTooltip={undefined}
						onClick={handlePrevPage}
						testId="timeline-prev-page"
						aria-label="Previous page"
					>
						<ChevronLeft size={14} />
					</Button>
					<Button
						icon
						variant="ghost"
						color="secondary"
						size="sm"
						disabled={!hasNextPage}
						disabledTooltip={undefined}
						onClick={handleNextPage}
						testId="timeline-next-page"
						aria-label="Next page"
					>
						<ChevronRight size={14} />
					</Button>
				</div>
			</div>
		</div>
	);
}

function TimelineTable(): JSX.Element {
	return (
		<QuerySearchV2Provider
			queryParamKey={ALERT_HISTORY_EXPRESSION_KEY}
			initialExpression=""
			persistOnUnmount
		>
			<TimelineTableContent />
		</QuerySearchV2Provider>
	);
}

export default TimelineTable;
