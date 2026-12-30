import {
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
} from 'api/generated/services/sigNoz.schemas';

export const MEMBERS_PAGE_SIZE = 20;

// `user_list_filter_invalid`: DSL syntax / key / operator; `user_list_invalid`: other list params.
export const MEMBERS_LIST_INVALID_ERROR_CODES: readonly string[] = [
	'user_list_filter_invalid',
	'user_list_invalid',
];

export const MEMBERS_QUERY_PARAMS = {
	PAGE: 'page',
	SEARCH: 'search',
	INVITE: 'invite',
	ORDER_BY: 'orderBy',
} as const;

export const MEMBERS_DEFAULT_SORT = TypesUserListSortDTO.created_at;
export const MEMBERS_DEFAULT_ORDER = TypesUserListOrderDTO.desc;

// Invites have no name, so the Name / Email column sorts by email, which every row has.
export const MEMBERS_COLUMN_SORT: Readonly<
	Record<string, TypesUserListSortDTO>
> = {
	name: TypesUserListSortDTO.email,
	joinedOn: TypesUserListSortDTO.created_at,
};
