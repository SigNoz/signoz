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
} as const;
