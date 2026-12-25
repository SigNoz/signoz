import { keepPreviousData } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useListUsersV3 } from 'api/generated/services/users';
import useDebounce from 'hooks/useDebounce';
import { UserListPermission } from 'lib/authz/hooks/useAuthZ/permissions/user.permissions';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';

import { CREATOR_OPTIONS_LIMIT, CREATOR_SEARCH_DEBOUNCE_MS } from './constants';
import { escapeLiteral } from './dsl/dslGrammar';
import type {
	CreatorOption,
	UseCreatorOptionsArgs,
	UseCreatorOptionsReturn,
} from './types';

// Creator-filter options from the org's users: the first page by email, or the
// users matching the typed text, searched on the server.
export function useCreatorOptions({
	currentUserEmail,
	fallbackEmails,
}: UseCreatorOptionsArgs): UseCreatorOptionsReturn {
	const { permissions } = useAuthZ([UserListPermission]);
	const canListUsers = permissions?.[UserListPermission]?.isGranted ?? false;

	const [searchValue, setSearchValue] = useState('');
	const debouncedSearchText = useDebounce(
		searchValue.trim(),
		CREATOR_SEARCH_DEBOUNCE_MS,
	);

	// Without `list:user` the list isn't fetched: options shrink to "me" and the
	// page's authors, with bare emails instead of display names.
	const {
		data,
		isFetching,
		isPlaceholderData: isPreviousData,
	} = useListUsersV3(
		{
			limit: CREATOR_OPTIONS_LIMIT,
			sort: TypesUserListSortDTO.email,
			order: TypesUserListOrderDTO.asc,
			// Free text: the server matches it against name and email, ignoring case.
			...(debouncedSearchText
				? { query: escapeLiteral(debouncedSearchText) }
				: {}),
		},
		{ query: { enabled: canListUsers, placeholderData: keepPreviousData } },
	);

	// The text the shown response answers. `data` stays the previous response
	// until the new one lands, so the list (and "me") holds until then too.
	// Set during render: an effect would paint one frame of mismatched list.
	const [answeredSearchText, setAnsweredSearchText] = useState('');
	if (data && !isPreviousData && answeredSearchText !== debouncedSearchText) {
		setAnsweredSearchText(debouncedSearchText);
	}

	const options = useMemo<CreatorOption[]>(() => {
		const users = data?.data.users ?? [];
		const emails = new Set<string>();
		// A search shows only its matches; "me" and the page's authors would not match.
		if (!answeredSearchText) {
			if (currentUserEmail) {
				emails.add(currentUserEmail);
			}
			// Until the org list resolves (or if it comes back empty), keep the page's
			// authors selectable so the filter never regresses to just "me".
			if (users.length === 0) {
				[...fallbackEmails].sort().forEach((e) => emails.add(e));
			}
		}
		users.forEach((u) => u.email && emails.add(u.email));

		const labelFor = (email: string): string => {
			if (email === currentUserEmail) {
				return `${email} (me)`;
			}
			const match = users.find((u) => u.email === email);
			return match?.displayName ? `${match.displayName} (${email})` : email;
		};

		// "Me" first, then the users in the server's order.
		return [...emails].map((email) => ({ email, label: labelFor(email) }));
	}, [data, answeredSearchText, currentUserEmail, fallbackEmails]);

	if (!canListUsers) {
		return { options };
	}
	return {
		options,
		searchValue,
		onSearch: setSearchValue,
		// Spins through the debounce too, so the held list reads as searching.
		isLoading: isFetching || searchValue.trim() !== debouncedSearchText,
	};
}
