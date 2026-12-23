import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { MoveUpRight } from '@signozhq/icons';
import { Pagination } from '@signozhq/ui/pagination';
import logEvent from 'api/common/logEvent';
import emptyStateUrl from 'assets/Icons/emptyState.svg';
import cx from 'classnames';
import QuerySearch from 'components/QueryBuilderV2/QueryV2/QuerySearch/QuerySearch';
import QueryCancelledPlaceholder from 'components/QueryCancelledPlaceholder';
import TanStackTable from 'components/TanStackTableView';
import { initialQueriesMap } from 'constants/queryBuilder';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import RightToolbarActions from 'container/QueryBuilder/components/ToolbarActions/RightToolbarActions';
import Toolbar from 'container/Toolbar/Toolbar';
import { useGetCompositeQueryParam } from 'hooks/queryBuilder/useGetCompositeQueryParam';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useQueryOperations } from 'hooks/queryBuilder/useQueryBuilderOperations';
import { useShareBuilderUrl } from 'hooks/queryBuilder/useShareBuilderUrl';
import { useListOverview } from 'hooks/thirdPartyApis/useListOverview';
import { get } from 'lodash-es';
import { parseAsString, useQueryStates } from 'nuqs';
import { AppState } from 'store/reducers';
import { BaseAutocompleteData } from 'types/api/queryBuilder/queryAutocompleteResponse';
import { HandleChangeQueryDataV5 } from 'types/common/operations.types';
import { DataSource } from 'types/common/queryBuilder';
import { GlobalReducer } from 'types/reducer/globalTime';
import DOCLINKS from 'utils/docLinks';

import { ApiMonitoringHardcodedAttributeKeys } from '../../constants';
import {
	ALL_ENDPOINTS_EXPRESSION_KEY,
	ENDPOINT_STATS_EXPRESSION_KEY,
} from '../../filterParamKeys';
import { DEFAULT_PARAMS, useApiMonitoringParams } from '../../queryParams';
import { APIDomainsRowData } from '../../types';
import { useSortedRows } from '../../useSortedRows';
import { columnsConfig, formatDataForTable } from '../../utils';
import DomainDetails from './DomainDetails/DomainDetails';
import { useConvertLegacyFilterLinks } from './hooks/useConvertLegacyFilterLinks';

import '../Explorer.styles.scss';

const PAGE_SIZES = [10, 20, 50, 100];
// Below this the page-size picker has nothing useful to offer.
const PAGE_SIZE_PICKER_MIN_ROWS = 50;

function DomainList(): JSX.Element {
	const [params, setParams] = useApiMonitoringParams();
	const { showIP, selectedDomain } = params;
	const [, setDrawerFilters] = useQueryStates({
		[ALL_ENDPOINTS_EXPRESSION_KEY]: parseAsString,
		[ENDPOINT_STATS_EXPRESSION_KEY]: parseAsString,
	});
	const [selectedDomainIndex, setSelectedDomainIndex] = useState<number>(-1);
	useConvertLegacyFilterLinks();
	const { maxTime, minTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	const queryClient = useQueryClient();
	const { currentQuery, handleRunQuery } = useQueryBuilder();
	const query = useMemo(
		() => currentQuery?.builder?.queryData[0] || null,
		[currentQuery],
	);

	const { handleChangeQueryData } = useQueryOperations({
		index: 0,
		query,
	});

	const compositeData = useGetCompositeQueryParam();
	const listFilterExpression =
		compositeData?.builder?.queryData[0]?.filter?.expression ?? '';

	const [isCancelled, setIsCancelled] = useState(false);

	const handleCancelQuery = useCallback(() => {
		queryClient.cancelQueries([REACT_QUERY_KEY.GET_DOMAINS_LIST]);
		setIsCancelled(true);
	}, [queryClient]);

	const handleStageAndRunQuery = useCallback(() => {
		setIsCancelled(false);
		queryClient.invalidateQueries([REACT_QUERY_KEY.GET_DOMAINS_LIST]);
		handleRunQuery();
	}, [queryClient, handleRunQuery]);

	const { data, isLoading, isFetching } = useListOverview({
		start: minTime,
		end: maxTime,
		show_ip: Boolean(showIP),
		filter: {
			expression: `kind_string = 'Client' ${get(
				compositeData,
				'builder.queryData[0].filter.expression',
				'',
			)}`,
		},
	});

	// initialise tab with default query.
	useShareBuilderUrl({
		defaultValue: {
			...initialQueriesMap.traces,
			builder: {
				...initialQueriesMap.traces.builder,
				queryData: [
					{
						...initialQueriesMap.traces.builder.queryData[0],
						dataSource: DataSource.TRACES,
						aggregateOperator: 'noop',
						aggregateAttribute: {
							...(initialQueriesMap.traces.builder.queryData[0]
								.aggregateAttribute as BaseAutocompleteData),
						},
					},
				],
			},
		},
	});

	const handleSearchChange = useCallback(
		(value: string) => {
			(handleChangeQueryData as HandleChangeQueryDataV5)('filter', {
				expression: value,
			});
		},
		[handleChangeQueryData],
	);

	const formattedDataForTable = useMemo(
		() =>
			formatDataForTable(
				data?.data?.data?.data.results[0]?.data || [],
				data?.data?.data?.data.results[0]?.columns || [],
			),
		[data],
	);

	const { sortedRows, orderBy, onSort } = useSortedRows(
		formattedDataForTable,
		columnsConfig,
	);
	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
	const lastPage = Math.max(1, Math.ceil(sortedRows.length / pageSize));
	const currentPage = Math.min(page, lastPage);
	const isTableLoading = isFetching || isLoading;
	const pageRows = isTableLoading
		? []
		: sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

	const selectDomain = (index: number): void => {
		setSelectedDomainIndex(index);
		setParams({
			selectedDomain: formattedDataForTable[index]?.domainName,
			selectedView: DEFAULT_PARAMS.selectedView,
			selectedEndPointName: DEFAULT_PARAMS.selectedEndPointName,
		});
	};

	const handleRowClick = (record: APIDomainsRowData): void => {
		selectDomain(
			formattedDataForTable.findIndex((item) => item.key === record.key),
		);
		// The drawer tabs start from the list's filter
		void setDrawerFilters({
			[ALL_ENDPOINTS_EXPRESSION_KEY]: listFilterExpression || null,
			[ENDPOINT_STATS_EXPRESSION_KEY]: listFilterExpression || null,
		});
		logEvent('API Monitoring: Domain name row clicked', {});
	};

	// Auto-reset cancelled state when a new fetch starts
	useEffect(() => {
		if (isFetching) {
			setIsCancelled(false);
		}
	}, [isFetching]);

	// Open drawer if selectedDomain is set in URL
	useEffect(() => {
		if (selectedDomain && formattedDataForTable?.length > 0) {
			const idx = formattedDataForTable.findIndex(
				(item) => item.domainName === selectedDomain,
			);
			setSelectedDomainIndex(idx);
		}
	}, [selectedDomain, formattedDataForTable]);

	return (
		<section className={cx('api-module-right-section')}>
			<Toolbar
				showAutoRefresh={false}
				rightActions={
					<RightToolbarActions
						onStageRunQuery={handleStageAndRunQuery}
						isLoadingQueries={isFetching}
						handleCancelQuery={handleCancelQuery}
					/>
				}
			/>
			<div className={cx('api-monitoring-list-header')}>
				<QuerySearch
					dataSource={DataSource.TRACES}
					queryData={query}
					onChange={handleSearchChange}
					onRun={handleStageAndRunQuery}
					placeholder="Enter your filter query (e.g., deployment.environment = 'otel-demo' AND service.name = 'frontend')"
					hardcodedAttributeKeys={ApiMonitoringHardcodedAttributeKeys}
				/>
			</div>
			{isCancelled && formattedDataForTable.length === 0 && (
				<QueryCancelledPlaceholder subText='Click "Run Query" to load API monitoring data.' />
			)}
			{!isCancelled &&
				!isFetching &&
				!isLoading &&
				formattedDataForTable.length === 0 && (
					<div
						className="no-filtered-domains-message-container"
						data-testid="api-monitoring-empty-state"
					>
						<div className="no-filtered-domains-message-content">
							<img
								src={emptyStateUrl}
								alt="thinking-emoji"
								className="empty-state-svg"
							/>

							<div className="no-filtered-domains-message">
								<div className="no-domain-title">
									No External API calls detected with applied filters.
								</div>
								<div className="no-domain-subtitle">
									Ensure all HTTP client spans are being sent with kind as{' '}
									<span className="attribute">Client</span> and url set in{' '}
									<span className="attribute">url.full</span> or{' '}
									<span className="attribute">http.url</span> attribute.
								</div>
								<a
									href={DOCLINKS.EXTERNAL_API_MONITORING}
									target="_blank"
									rel="noreferrer"
									className="external-api-doc-link"
								>
									Learn how External API monitoring works in SigNoz{' '}
									<MoveUpRight size={14} />
								</a>
							</div>
						</div>
					</div>
				)}
			{(isFetching || isLoading || formattedDataForTable.length > 0) && (
				<div className="api-monitoring-domain-list-table">
					<TanStackTable<APIDomainsRowData>
						testId="api-monitoring-domain-table"
						data={pageRows}
						columns={columnsConfig}
						orderBy={orderBy}
						onSort={onSort}
						isLoading={isTableLoading}
						emptyContent={null}
						getRowKey={(row): string => row.key}
						getRowTestId={(row): string => `domain-row-${row.domainName}`}
						onRowClick={handleRowClick}
						disableVirtualScroll
					/>
					{!isTableLoading && sortedRows.length > pageSize && (
						<div className="api-monitoring-pagination">
							<Pagination
								current={currentPage}
								pageSize={pageSize}
								total={sortedRows.length}
								showTotal={false}
								onPageChange={setPage}
								onPageSizeChange={setPageSize}
								pageSizeOptions={
									sortedRows.length > PAGE_SIZE_PICKER_MIN_ROWS && {
										label: 'Page Size',
										items: PAGE_SIZES.map((size) => ({
											value: size,
											label: `${size} / page`,
										})),
									}
								}
							/>
						</div>
					)}
				</div>
			)}
			{selectedDomainIndex !== -1 && (
				<DomainDetails
					domainData={formattedDataForTable[selectedDomainIndex]}
					selectedDomainIndex={selectedDomainIndex}
					setSelectedDomainIndex={selectDomain}
					domainListLength={formattedDataForTable.length}
					handleClose={(): void => {
						setSelectedDomainIndex(-1);
						setParams(DEFAULT_PARAMS);
						void setDrawerFilters({
							[ALL_ENDPOINTS_EXPRESSION_KEY]: null,
							[ENDPOINT_STATS_EXPRESSION_KEY]: null,
						});
					}}
					domainListFilterExpression={listFilterExpression}
				/>
			)}
		</section>
	);
}

export default DomainList;
