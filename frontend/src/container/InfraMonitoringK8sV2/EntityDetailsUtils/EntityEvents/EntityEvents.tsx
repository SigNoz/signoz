import { useCallback, useEffect, useMemo } from 'react';
import { Button } from '@signozhq/ui/button';
import TanStackTable, {
	type TableColumnDef,
} from 'components/TanStackTableView';
import {
	QuerySearchV2Provider,
	useExpression,
	useInitialExpression,
	useInputExpression,
	useQuerySearchInitialExpressionProp,
	useQuerySearchOnChange,
	useQuerySearchOnRun,
	useUserExpression,
} from 'components/QueryBuilderV2';
import QuerySearch from 'components/QueryBuilderV2/QueryV2/QuerySearch/QuerySearch';
import {
	combineInitialAndUserExpression,
	getUserExpressionFromCombined,
} from 'components/QueryBuilderV2/QueryV2/QuerySearch/utils';
import Controls from 'container/Controls';
import { InfraMonitoringEntity } from 'container/InfraMonitoringK8sV2/constants';
import LoadingContainer from 'container/InfraMonitoringK8sV2/LoadingContainer';
import RunQueryBtn from 'container/QueryBuilder/components/RunQueryBtn/RunQueryBtn';
import { ChevronDown, ChevronRight } from '@signozhq/icons';
import { getBodyDisplay } from 'lib/logs/logBody';
import { saveRecentQueryByExpression } from 'lib/recentQueries/saveRecentQuery';
import { useQueryState } from 'nuqs';
import { DataSource } from 'types/common/queryBuilder';
import { parseAsJsonNoValidate } from 'utils/nuqsParsers';
import { validateQuery } from 'utils/queryValidationUtils';

import EntityDateTimeSelector from '../EntityDateTimeSelector/EntityDateTimeSelector';
import { useEntityDetailsTime } from '../EntityDateTimeSelector/useEntityDetailsTime';
import EntityEmptyState from '../EntityEmptyState/EntityEmptyState';
import EntityError from '../EntityError/EntityError';
import { EventContents } from './EventsContent';
import EventsNotConfigured from './EventsNotConfigured';
import { K8S_ENTITY_EVENTS_EXPRESSION_KEY, useEntityEvents } from './hooks';
import { getEntityEventsQueryPayload, isEventsKeyNotFoundError } from './utils';

import styles from './EntityEvents.module.scss';
import { useTimezone } from 'providers/Timezone';
import { logInfraDrawerFilterCustomizedEvent } from 'container/InfraMonitoringK8sV2/EntityDetailsUtils/events';

interface EventDataType {
	key: string;
	timestamp: string;
	body: string;
	id: string;
	severity: string;
	attributes_string?: Record<string, string>;
	resources_string?: Record<string, string>;
}

interface Props {
	queryKey: string;
	category: InfraMonitoringEntity;
	initialExpression: string;
}

const PAGE_SIZE_OPTIONS = [10, 20, 50];

const handleExpandRow = (record: EventDataType): JSX.Element => (
	<EventContents
		data={{ ...record.attributes_string, ...record.resources_string }}
	/>
);

function EntityEventsContent({
	queryKey,
	category,
}: Omit<Props, 'initialExpression'>): JSX.Element {
	const { timeRange } = useEntityDetailsTime();
	const expression = useExpression();
	const inputExpression = useInputExpression();
	const userExpression = useUserExpression();
	const initialExpression = useInitialExpression();
	const querySearchOnChange = useQuerySearchOnChange();
	const querySearchOnRun = useQuerySearchOnRun();
	const querySearchInitialExpressionProp = useQuerySearchInitialExpressionProp();

	const [pagination, setPagination] = useQueryState(
		'eventsPagination',
		parseAsJsonNoValidate<{ offset: number; limit: number }>(),
	);

	const pageSize = pagination?.limit || PAGE_SIZE_OPTIONS[0];
	const offset = pagination?.offset || 0;

	const {
		events,
		isLoading,
		isFetching,
		isError,
		error,
		currentCount,
		hasMore,
		refetch,
		cancel,
	} = useEntityEvents({
		queryKey,
		timeRange,
		expression,
		offset,
		pageSize,
	});

	const handleRunQuery = useCallback(
		(updatedExpression?: string): void => {
			const newUserExpression = updatedExpression
				? getUserExpressionFromCombined(initialExpression, updatedExpression)
				: inputExpression;
			const validation = validateQuery(
				initialExpression
					? combineInitialAndUserExpression(initialExpression, newUserExpression)
					: newUserExpression || '',
			);
			if (validation.isValid) {
				saveRecentQueryByExpression(DataSource.LOGS, newUserExpression);
				querySearchOnRun(newUserExpression || '');

				logInfraDrawerFilterCustomizedEvent(
					category,
					'events',
					newUserExpression || '',
					'search',
				);

				refetch();
			}
		},
		[inputExpression, initialExpression, refetch, querySearchOnRun, category],
	);

	const queryData = useMemo(
		() =>
			getEntityEventsQueryPayload({
				start: timeRange.startTime,
				end: timeRange.endTime,
				expression: userExpression || '',
			}).queryData,
		[timeRange.startTime, timeRange.endTime, userExpression],
	);

	const formattedEvents = useMemo<EventDataType[]>(
		() =>
			events.map((event) => ({
				key: event.data.id,
				id: event.data.id,
				timestamp: event.timestamp,
				body: getBodyDisplay(event.data.body),
				severity: event.data.severity_text,
				attributes_string: event.data.attributes_string,
				resources_string: event.data.resources_string,
			})),
		[events],
	);

	const { formatTimezoneAdjustedTimestamp } = useTimezone();
	const columns: TableColumnDef<EventDataType>[] = useMemo(
		() => [
			{
				id: 'expand',
				header: '',
				width: { fixed: 48 },
				enableMove: false,
				enableRemove: false,
				enableResize: false,
				cell: ({ canExpand, isExpanded, toggleExpanded }): JSX.Element | null =>
					canExpand ? (
						<Button
							variant="ghost"
							color="secondary"
							size="sm"
							icon
							aria-label={isExpanded ? 'Collapse row' : 'Expand row'}
							onClick={toggleExpanded}
						>
							{isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
						</Button>
					) : null,
			},
			{
				id: 'severity',
				header: 'Severity',
				accessorKey: 'severity',
				width: { default: 100 },
				enableMove: false,
				cell: ({ row }): string => row.severity,
			},
			{
				id: 'timestamp',
				header: 'Timestamp',
				accessorKey: 'timestamp',
				width: { default: 240 },
				enableMove: false,
				cell: ({ row }): JSX.Element => (
					<TanStackTable.Text>
						{formatTimezoneAdjustedTimestamp(row.timestamp)}
					</TanStackTable.Text>
				),
			},
			{
				id: 'body',
				header: 'Body',
				accessorKey: 'body',
				enableMove: false,
				cell: ({ row }): string => row.body,
			},
		],
		[formatTimezoneAdjustedTimestamp],
	);

	useEffect(() => {
		return (): void => {
			void setPagination(null);
		};
	}, [setPagination]);

	const isDataEmpty =
		!isLoading && !isFetching && !isError && formattedEvents.length === 0;
	const hasAdditionalFilters = !!userExpression?.trim();

	return (
		<div className={styles.container}>
			<div className={styles.filterContainer}>
				<div className={styles.filterContainerTime}>
					<EntityDateTimeSelector category={category} />

					<RunQueryBtn
						isLoadingQueries={isFetching}
						onStageRunQuery={(): void => handleRunQuery()}
						handleCancelQuery={cancel}
						testId="entity-events-run-query-btn"
					/>
				</div>

				<div className={styles.filterQuerySearch}>
					<QuerySearch
						onChange={querySearchOnChange}
						queryData={queryData}
						dataSource={DataSource.LOGS}
						onRun={handleRunQuery}
						initialExpression={querySearchInitialExpressionProp}
					/>
				</div>
			</div>

			{isLoading && formattedEvents.length === 0 && <LoadingContainer />}

			{isDataEmpty && <EntityEmptyState hasFilters={hasAdditionalFilters} />}

			{isError && !isLoading && isEventsKeyNotFoundError(error) && (
				<EventsNotConfigured />
			)}

			{isError && !isLoading && !isEventsKeyNotFoundError(error) && (
				<EntityError />
			)}

			{!isLoading && !isError && formattedEvents.length > 0 && (
				<div className={styles.eventsTable}>
					<div className={styles.controls}>
						<Controls
							totalCount={hasMore ? currentCount + 1 : currentCount}
							countPerPage={pageSize}
							offset={offset}
							perPageOptions={PAGE_SIZE_OPTIONS}
							isLoading={isFetching}
							handleNavigatePrevious={(): void => {
								void setPagination({
									offset: Math.max(0, offset - pageSize),
									limit: pageSize,
								});
							}}
							handleNavigateNext={(): void => {
								void setPagination({
									offset: offset + pageSize,
									limit: pageSize,
								});
							}}
							handleCountItemsPerPageChange={(value): void => {
								void setPagination({
									offset: 0,
									limit: value,
								});
							}}
						/>
					</div>

					<TanStackTable<EventDataType>
						data={formattedEvents}
						columns={columns}
						isLoading={isFetching && formattedEvents.length === 0}
						getRowKey={(record): string => record.id}
						getRowCanExpand={(record): boolean => record.body !== 'Not Expandable'}
						renderExpandedRow={handleExpandRow}
						disableVirtualScroll
					/>
				</div>
			)}
		</div>
	);
}

function EntityEvents({ initialExpression, ...rest }: Props): JSX.Element {
	return (
		<QuerySearchV2Provider
			queryParamKey={K8S_ENTITY_EVENTS_EXPRESSION_KEY}
			initialExpression={initialExpression}
			persistOnUnmount
		>
			<EntityEventsContent {...rest} />
		</QuerySearchV2Provider>
	);
}

export default EntityEvents;
