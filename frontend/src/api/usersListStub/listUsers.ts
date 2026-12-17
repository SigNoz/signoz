import type { InvalidateOptions, QueryClient, QueryKey } from 'react-query';
import type {
	ListUsers200 as LegacyListUsers200,
	TypesUserDTO,
} from 'api/generated/services/sigNoz.schemas';
import { GeneratedAPIInstance } from 'api/generatedAPIInstance';

import {
	LIST_USERS_DEFAULT_LIMIT,
	LIST_USERS_DEFAULT_ORDER,
	LIST_USERS_DEFAULT_SORT,
	LIST_USERS_RESERVED_KEYWORDS,
	LIST_USERS_URL,
	SORT_FIELD,
} from './constants';
import {
	type ListUsers200,
	type ListUsersParams,
	type TypesListableUserDTO,
	TypesUserListOrderDTO,
} from './types';

// Missing values sort last in either order; ties break on id, as the API does.
function compareUsers(
	a: TypesUserDTO,
	b: TypesUserDTO,
	params: ListUsersParams,
): number {
	const field = SORT_FIELD[params.sort ?? LIST_USERS_DEFAULT_SORT];
	const direction =
		(params.order ?? LIST_USERS_DEFAULT_ORDER) === TypesUserListOrderDTO.asc
			? 1
			: -1;
	const left = a[field];
	const right = b[field];
	if (left === right) {
		return a.id < b.id ? -1 : 1;
	}
	if (left === undefined) {
		return 1;
	}
	if (right === undefined) {
		return -1;
	}
	return (left < right ? -1 : 1) * direction;
}

export function toListableUsers(
	users: TypesUserDTO[],
	params: ListUsersParams = {},
): TypesListableUserDTO {
	const offset = params.offset ?? 0;
	const limit = params.limit ?? LIST_USERS_DEFAULT_LIMIT;
	return {
		users: [...users]
			.sort((a, b) => compareUsers(a, b, params))
			.slice(offset, offset + limit),
		total: users.length,
		reservedKeywords: LIST_USERS_RESERVED_KEYWORDS,
	};
}

// Today's API ignores the params and returns every user as an array, so the
// page is cut here; `query` is not applied. A response already in the paged
// shape (msw in tests and stories) passes through.
export async function listUsers(
	params?: ListUsersParams,
	signal?: AbortSignal,
): Promise<ListUsers200> {
	const response = await GeneratedAPIInstance<ListUsers200 | LegacyListUsers200>(
		{ url: LIST_USERS_URL, method: 'GET', params, signal },
	);

	if (Array.isArray(response.data)) {
		return {
			data: toListableUsers(response.data, params),
			status: response.status,
		};
	}
	return response as ListUsers200;
}

export function getListUsersQueryKey(params?: ListUsersParams): QueryKey {
	return [LIST_USERS_URL, ...(params ? [params] : [])] as const;
}

export async function invalidateListUsers(
	queryClient: QueryClient,
	params?: ListUsersParams,
	options?: InvalidateOptions,
): Promise<QueryClient> {
	await queryClient.invalidateQueries(
		{ queryKey: getListUsersQueryKey(params) },
		options,
	);
	return queryClient;
}
