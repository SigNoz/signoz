import type {
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	parseAsBoolean,
	parseAsInteger,
	parseAsString,
	parseAsStringLiteral,
	useQueryState,
} from 'nuqs';

import {
	MEMBERS_DEFAULT_ORDER,
	MEMBERS_DEFAULT_SORT,
	MEMBERS_QUERY_PARAMS,
	MEMBERS_SORT_COLUMNS,
	MEMBERS_SORT_ORDERS,
} from './constants';
import { MEMBERS_DEFAULT_QUERY } from './list.config';

type SetParam<T> = (value: T | null) => Promise<URLSearchParams>;

interface UseMembersQueryParamsReturn {
	page: number;
	setPage: SetParam<number>;
	search: string;
	setSearch: SetParam<string>;
	sort: TypesUserListSortDTO;
	setSort: SetParam<TypesUserListSortDTO>;
	order: TypesUserListOrderDTO;
	setOrder: SetParam<TypesUserListOrderDTO>;
	isInviteOpen: boolean;
	setIsInviteOpen: SetParam<boolean>;
}

export function useMembersQueryParams(): UseMembersQueryParamsReturn {
	const [page, setPage] = useQueryState(
		MEMBERS_QUERY_PARAMS.PAGE,
		parseAsInteger.withDefault(1),
	);
	// Search, sort and order are pushed, so Back undoes them.
	const [search, setSearch] = useQueryState(
		MEMBERS_QUERY_PARAMS.SEARCH,
		parseAsString
			.withDefault(MEMBERS_DEFAULT_QUERY)
			.withOptions({ history: 'push' }),
	);
	const [sort, setSort] = useQueryState(
		MEMBERS_QUERY_PARAMS.SORT,
		parseAsStringLiteral(MEMBERS_SORT_COLUMNS)
			.withDefault(MEMBERS_DEFAULT_SORT)
			.withOptions({ history: 'push' }),
	);
	const [order, setOrder] = useQueryState(
		MEMBERS_QUERY_PARAMS.ORDER,
		parseAsStringLiteral(MEMBERS_SORT_ORDERS)
			.withDefault(MEMBERS_DEFAULT_ORDER)
			.withOptions({ history: 'push' }),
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
		sort,
		setSort,
		order,
		setOrder,
		isInviteOpen,
		setIsInviteOpen,
	};
}
