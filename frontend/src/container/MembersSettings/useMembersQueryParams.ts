import type { SortState } from 'components/TanStackTableView';
import {
	parseAsBoolean,
	parseAsInteger,
	parseAsString,
	useQueryState,
} from 'nuqs';
import { parseAsJsonNoValidate } from 'utils/nuqsParsers';

import { MEMBERS_QUERY_PARAMS } from './constants';
import { MEMBERS_DEFAULT_QUERY } from './list.config';

type SetParam<T> = (value: T | null) => Promise<URLSearchParams>;

interface UseMembersQueryParamsReturn {
	page: number;
	setPage: SetParam<number>;
	search: string;
	setSearch: SetParam<string>;
	orderBy: SortState | null;
	isInviteOpen: boolean;
	setIsInviteOpen: SetParam<boolean>;
}

export function useMembersQueryParams(): UseMembersQueryParamsReturn {
	const [page, setPage] = useQueryState(
		MEMBERS_QUERY_PARAMS.PAGE,
		parseAsInteger.withDefault(1),
	);
	// Search and sort (written by the members table) are pushed, so Back undoes them.
	const [search, setSearch] = useQueryState(
		MEMBERS_QUERY_PARAMS.SEARCH,
		parseAsString
			.withDefault(MEMBERS_DEFAULT_QUERY)
			.withOptions({ history: 'push' }),
	);
	// null is the default sort.
	const [orderBy] = useQueryState(
		MEMBERS_QUERY_PARAMS.ORDER_BY,
		parseAsJsonNoValidate<SortState>(),
	);
	const [isInviteOpen, setIsInviteOpen] = useQueryState(
		MEMBERS_QUERY_PARAMS.INVITE,
		parseAsBoolean.withDefault(false),
	);

	return {
		page,
		setPage,
		search,
		setSearch,
		orderBy,
		isInviteOpen,
		setIsInviteOpen,
	};
}
