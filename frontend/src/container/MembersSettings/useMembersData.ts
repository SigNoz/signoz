import { useMemo } from 'react';
import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import type {
	RenderErrorResponseDTO,
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useListUsersV3 } from 'api/generated/services/users';
import type { ErrorType } from 'api/generatedAPIInstance';
import type { MemberRow } from 'components/MembersTable/MembersTable';

import {
	MEMBERS_LIST_INVALID_ERROR_CODES,
	MEMBERS_PAGE_SIZE,
} from './constants';
import { toMemberRow } from './utils';

interface UseMembersDataArgs {
	query: string;
	page: number;
	sort: TypesUserListSortDTO;
	order: TypesUserListOrderDTO;
	enabled: boolean;
}

interface UseMembersDataReturn {
	members: MemberRow[];
	total: number;
	reservedKeywords: string[] | undefined;
	isFetching: boolean;
	isError: boolean;
	error: ErrorType<RenderErrorResponseDTO> | null;
	// The API's rejection of the query itself, shown in place of the table.
	queryError: string | null;
}

export function useMembersData({
	query,
	page,
	sort,
	order,
	enabled,
}: UseMembersDataArgs): UseMembersDataReturn {
	const { data, isFetching, isError, error } = useListUsersV3(
		{
			limit: MEMBERS_PAGE_SIZE,
			offset: Math.max(0, page - 1) * MEMBERS_PAGE_SIZE,
			sort,
			order,
			...(query ? { query } : {}),
		},
		{ query: { enabled, keepPreviousData: true } },
	);

	const members = useMemo(
		(): MemberRow[] => (data?.data.users ?? []).map(toMemberRow),
		[data],
	);

	const apiError = useMemo(() => convertToApiError(error), [error]);
	const errorCode = apiError?.getErrorCode();
	const isQueryError =
		!!errorCode && MEMBERS_LIST_INVALID_ERROR_CODES.includes(errorCode);

	return {
		members: isQueryError ? [] : members,
		total: isQueryError ? 0 : (data?.data.total ?? 0),
		reservedKeywords: data?.data.reservedKeywords,
		isFetching,
		isError: isError && !isQueryError,
		error,
		queryError: isQueryError ? (apiError?.getErrorMessage() ?? null) : null,
	};
}
