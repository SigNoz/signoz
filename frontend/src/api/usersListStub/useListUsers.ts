import { useQuery } from 'react-query';
import type { UseQueryOptions, UseQueryResult } from 'react-query';
import type { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';

import { getListUsersQueryKey, listUsers } from './listUsers';
import type { ListUsers200, ListUsersParams } from './types';

export function useListUsers<
	TData = ListUsers200,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListUsersParams,
	options?: { query?: UseQueryOptions<ListUsers200, TError, TData> },
): UseQueryResult<TData, TError> {
	const { query: queryOptions } = options ?? {};

	return useQuery<ListUsers200, TError, TData>({
		queryKey: queryOptions?.queryKey ?? getListUsersQueryKey(params),
		queryFn: ({ signal }) => listUsers(params, signal),
		...queryOptions,
	});
}
