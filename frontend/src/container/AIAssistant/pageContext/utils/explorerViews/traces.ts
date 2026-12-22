import { PANEL_TYPES } from 'constants/queryBuilder';
import { DEFAULT_PER_PAGE_VALUE } from 'container/Controls/config';
import { getListViewQuery as getTracesListViewQuery } from 'container/TracesExplorer/explorerUtils';
import { getListLimit } from 'container/TracesExplorer/ListView/utils';
import type { GetQueryResultsProps } from 'lib/dashboard/getQueryResults';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { getListOrderBy } from 'utils/explorerUtils';

import type { ListParams } from './types';

/** Only the traces List tab applies the user's sort; the Traces tab sends none. The List tab asks for every span field. */
export function toTracesRowsQuery(query: Query, panelType: PANEL_TYPES): Query {
	if (panelType !== PANEL_TYPES.LIST) {
		return getTracesListViewQuery(query);
	}
	const listQuery = getTracesListViewQuery(query, getListOrderBy(query));
	listQuery.builder.queryData.forEach((queryData) => {
		queryData.selectColumns = [];
	});
	listQuery.builder.queryTraceOperator?.forEach((traceOperator) => {
		traceOperator.selectColumns = [];
	});
	return listQuery;
}

/** The List tab's first page, or the Traces tab's current page. */
export function toTracesTableParams(
	rowsQuery: Query,
	panelType: PANEL_TYPES,
	{ tracesTablePage }: ListParams,
): GetQueryResultsProps['tableParams'] {
	if (panelType === PANEL_TYPES.TRACE) {
		return { pagination: tracesTablePage };
	}
	const limit = getListLimit(rowsQuery);
	return {
		pagination: {
			offset: 0,
			limit: limit
				? Math.min(DEFAULT_PER_PAGE_VALUE, limit)
				: DEFAULT_PER_PAGE_VALUE,
		},
	};
}
