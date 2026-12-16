import { PANEL_TYPES } from 'constants/queryBuilder';
import { TRACE_VIEW_DEFAULT_ORDER_BY } from 'container/LLMObservability/Explorer/constants';
import { getListViewQuery as getAIListViewQuery } from 'container/LLMObservability/Explorer/explorerUtils';
import { PER_PAGE_OPTIONS } from 'container/LLMObservability/Explorer/ListView/configs';
import { getDefaultPaginationConfig } from 'hooks/queryPagination/utils';
import type { GetQueryResultsProps } from 'lib/dashboard/getQueryResults';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { getListOrderBy } from 'utils/explorerUtils';

import type { ListParams } from './types';

/** The AI trace view falls back to its own default sort. */
export function toAIRowsQuery(query: Query, panelType: PANEL_TYPES): Query {
	const fallback =
		panelType === PANEL_TYPES.TRACE ? TRACE_VIEW_DEFAULT_ORDER_BY : undefined;
	return getAIListViewQuery(query, getListOrderBy(query, fallback));
}

export function toAITableParams(
	_rowsQuery: Query,
	panelType: PANEL_TYPES,
	{ pagination, columns }: ListParams,
): GetQueryResultsProps['tableParams'] {
	return panelType === PANEL_TYPES.LIST
		? {
				pagination: pagination ?? getDefaultPaginationConfig(PER_PAGE_OPTIONS),
				selectColumns: columns,
			}
		: { pagination };
}
