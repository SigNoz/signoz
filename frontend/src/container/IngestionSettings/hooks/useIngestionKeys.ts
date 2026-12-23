import { type ChangeEvent, useCallback, useEffect, useState } from 'react';
import {
	useGetIngestionKeys,
	useSearchIngestionKeys,
} from 'api/generated/services/gateway';
import useDebouncedFn from 'hooks/useDebouncedFunction';
import { useNotifications } from 'hooks/useNotifications';

import { FIRST_PAGE, INITIAL_PAGE_SIZE, SEARCH_PAGE_SIZE } from '../constants';
import type { UseIngestionKeysReturn } from '../types';
import { showErrorNotification } from '../utils';

/** The keys of the current page, or the matches while a search is typed. */
export function useIngestionKeys(canList: boolean): UseIngestionKeysReturn {
	const { notifications } = useNotifications();
	const [searchValue, setSearchValue] = useState('');
	const [searchText, setSearchText] = useState('');
	const [page, setPage] = useState(FIRST_PAGE);

	const isSearching = searchText.length > 0;

	const listQuery = useGetIngestionKeys(
		{ page, per_page: INITIAL_PAGE_SIZE },
		{ query: { enabled: !isSearching && canList } },
	);
	const searchQuery = useSearchIngestionKeys(
		{ page: FIRST_PAGE, per_page: SEARCH_PAGE_SIZE, name: searchText },
		{ query: { enabled: isSearching && canList } },
	);
	const {
		data,
		isLoading,
		isRefetching,
		isError,
		error,
		refetch: refetchQuery,
	} = isSearching ? searchQuery : listQuery;

	useEffect(() => {
		if (isError && error) {
			showErrorNotification(notifications, error);
		}
	}, [error, isError, notifications]);

	const refetch = useCallback(async (): Promise<void> => {
		if (canList) {
			await refetchQuery();
		}
	}, [canList, refetchQuery]);

	const setDebouncedSearchText = useDebouncedFn((text): void => {
		setSearchText(String(text));
	}, 500);

	const onSearch = useCallback(
		(event: ChangeEvent<HTMLInputElement>): void => {
			setSearchValue(event.target.value);
			setDebouncedSearchText(event.target.value);
		},
		[setDebouncedSearchText],
	);

	const clearSearch = useCallback((): void => {
		setSearchValue('');
		setSearchText('');
	}, []);

	return {
		keys: data?.data.keys ?? [],
		isLoading: isLoading || isRefetching,
		refetch,
		searchValue,
		onSearch,
		clearSearch,
		page,
		pageSize: isSearching ? SEARCH_PAGE_SIZE : INITIAL_PAGE_SIZE,
		total: data?.data._pagination?.total ?? 0,
		onPageChange: setPage,
	};
}
