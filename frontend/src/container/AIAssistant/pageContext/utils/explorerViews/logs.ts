import { PANEL_TYPES } from 'constants/queryBuilder';
import {
	getListQuery,
	getQueryByPanelType,
} from 'container/LogsExplorerViews/explorerUtils';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { getListOrderBy } from 'utils/explorerUtils';

import type { ListParams } from './types';

/** The logs list's first page; a copied log link keeps only that log and older ones. */
export function toLogsRowsQuery(
	query: Query,
	_panelType: PANEL_TYPES,
	{ activeLogId, pageSize }: ListParams,
): Query {
	const listQuery = getListQuery(query);
	if (!listQuery) {
		return query;
	}
	return (
		getQueryByPanelType(query, PANEL_TYPES.LIST, {
			filters: listQuery.filters,
			filter: listQuery.filter,
			activeLogId,
			pageSize,
			orderBy: getListOrderBy(query),
		}) ?? query
	);
}
