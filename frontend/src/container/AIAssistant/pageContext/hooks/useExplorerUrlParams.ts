import { QueryParams } from 'constants/query';
import { DEFAULT_PER_PAGE_VALUE } from 'container/Controls/config';
import {
	TRACES_TABLE_DEFAULT_LIMIT,
	TRACES_TABLE_PAGE_SIZE_KEY,
	TRACES_TABLE_QUERY_PARAMS,
} from 'container/TracesExplorer/TracesTable/constants';
import { usePreferredPageSize } from 'components/TanStackTableView/usePreferredPageSize.store';
import type { Pagination } from 'hooks/queryPagination';
import { parseAsInteger, useQueryStates } from 'nuqs';
import { parseAsJsonNoValidate } from 'utils/nuqsParsers';

import type { ListParams } from '../utils/explorerViews/types';

const EXPLORER_URL_PARAMS = {
	[QueryParams.activeLogId]: parseAsJsonNoValidate<string>(),
	[QueryParams.pageSize]: parseAsJsonNoValidate<number>(),
	[QueryParams.pagination]: parseAsJsonNoValidate<Pagination>(),
	[TRACES_TABLE_QUERY_PARAMS.page]: parseAsInteger,
	[TRACES_TABLE_QUERY_PARAMS.limit]: parseAsInteger,
};

/** The URL params the explorers' list and trace panels fetch their rows with. */
export function useExplorerUrlParams(): Omit<ListParams, 'columns'> {
	const [params] = useQueryStates(EXPLORER_URL_PARAMS);
	const [preferredTracesLimit] = usePreferredPageSize(
		TRACES_TABLE_PAGE_SIZE_KEY,
	);
	const tracesPage = params.page ?? 1;
	const tracesLimit =
		params.limit ?? preferredTracesLimit ?? TRACES_TABLE_DEFAULT_LIMIT;

	return {
		activeLogId: params.activeLogId,
		pageSize: params.pageSize ?? DEFAULT_PER_PAGE_VALUE,
		pagination: params.pagination ?? undefined,
		tracesTablePage: {
			offset: (tracesPage - 1) * tracesLimit,
			limit: tracesLimit,
		},
	};
}
