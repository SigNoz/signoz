import {
	parseAsBoolean,
	parseAsInteger,
	parseAsString,
	useQueryState,
} from 'nuqs';

import { MEMBERS_QUERY_PARAMS } from './constants';
import { MEMBERS_DEFAULT_QUERY } from './list.config';

type SetParam<T> = (value: T | null) => Promise<URLSearchParams>;

interface MembersQueryParams {
	page: number;
	setPage: SetParam<number>;
	search: string;
	setSearch: SetParam<string>;
	isInviteOpen: boolean;
	setIsInviteOpen: SetParam<boolean>;
}

export function useMembersQueryParams(): MembersQueryParams {
	const [page, setPage] = useQueryState(
		MEMBERS_QUERY_PARAMS.PAGE,
		parseAsInteger.withDefault(1),
	);
	// Pushed, so Back undoes a filter.
	const [search, setSearch] = useQueryState(
		MEMBERS_QUERY_PARAMS.SEARCH,
		parseAsString
			.withDefault(MEMBERS_DEFAULT_QUERY)
			.withOptions({ history: 'push' }),
	);
	const [isInviteOpen, setIsInviteOpen] = useQueryState(
		MEMBERS_QUERY_PARAMS.INVITE,
		parseAsBoolean.withDefault(false),
	);

	return { page, setPage, search, setSearch, isInviteOpen, setIsInviteOpen };
}
