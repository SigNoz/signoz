import { useMemo, useRef, useState } from 'react';
import {
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useListUsersV3 } from 'api/generated/services/users';
import useDebounce from 'hooks/useDebounce';
import { UserListPermission } from 'lib/authz/hooks/useAuthZ/permissions/user.permissions';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';

import { CREATOR_OPTIONS_LIMIT, CREATOR_SEARCH_DEBOUNCE_MS } from './constants';
import type { CreatorOption, CreatorOptionsReturnType } from './types';
import { creatorSearchQuery } from './utils';

interface Args {
	currentUserEmail: string;
	// Authors on the loaded page — kept selectable until the org list resolves.
	fallbackEmails: string[];
}

// Creator-filter options from the org's users: the first page by email, or the
// users matching the typed text, searched on the server.
export function useCreatorOptions({
	currentUserEmail,
	fallbackEmails,
}: Args): CreatorOptionsReturnType {
	const { permissions } = useAuthZ([UserListPermission]);
	const canListUsers = permissions?.[UserListPermission]?.isGranted ?? false;

	const [searchValue, setSearchValue] = useState('');
	const searchText = useDebounce(searchValue.trim(), CREATOR_SEARCH_DEBOUNCE_MS);

	// Without `list:user` the list isn't fetched: options shrink to "me" and the
	// page's authors, with bare emails instead of display names.
	const { data, isFetching, isPreviousData } = useListUsersV3(
		{
			limit: CREATOR_OPTIONS_LIMIT,
			sort: TypesUserListSortDTO.email,
			order: TypesUserListOrderDTO.asc,
			...(searchText ? { query: creatorSearchQuery(searchText) } : {}),
		},
		{ query: { enabled: canListUsers, keepPreviousData: true } },
	);

	// The text the shown response answers. `data` stays the previous response
	// until the new one lands, so the list (and "me") holds until then too.
	// Written during render: an effect would paint one frame of mismatched list.
	const answeredText = useRef('');
	if (data && !isPreviousData) {
		answeredText.current = searchText;
	}
	const shownText = answeredText.current;

	const options = useMemo<CreatorOption[]>(() => {
		const users = data?.data.users ?? [];
		const emails = new Set<string>();
		// A search shows only its matches; "me" and the page's authors would not match.
		if (!shownText) {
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
	}, [data, shownText, currentUserEmail, fallbackEmails]);

	if (!canListUsers) {
		return { options };
	}
	return {
		options,
		searchValue,
		onSearch: setSearchValue,
		// Spins through the debounce too, so the held list reads as searching.
		isLoading: isFetching || searchValue.trim() !== searchText,
	};
}
