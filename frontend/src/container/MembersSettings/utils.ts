import {
	TypesUserListOrderDTO,
	type TypesUserDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { MemberRow } from 'components/MembersTable/MembersTable';
import type { SortState } from 'components/TanStackTableView';
import { toISOString } from 'utils/app';

import {
	MEMBERS_COLUMN_SORT,
	MEMBERS_DEFAULT_ORDER,
	MEMBERS_DEFAULT_SORT,
} from './constants';
import type { MembersSort } from './types';

export enum MemberStatus {
	Active = 'Active',
	Invited = 'Invited',
	Deleted = 'Deleted',
	Anonymous = 'Anonymous',
}

export enum UserApiStatus {
	Active = 'active',
	PendingInvite = 'pending_invite',
	Deleted = 'deleted',
}

export function toMemberStatus(apiStatus: string): MemberStatus {
	switch (apiStatus) {
		case UserApiStatus.PendingInvite:
			return MemberStatus.Invited;
		case UserApiStatus.Deleted:
			return MemberStatus.Deleted;
		case UserApiStatus.Active:
			return MemberStatus.Active;
		default:
			return MemberStatus.Anonymous;
	}
}

export function toMemberRow(user: TypesUserDTO): MemberRow {
	return {
		id: user.id,
		name: user.displayName,
		email: user.email,
		status: toMemberStatus(user.status),
		joinedOn: toISOString(user.createdAt),
		updatedAt: toISOString(user.updatedAt),
	};
}

// A cleared sort, or a column the API can't sort by, is the default sort.
export function toMembersSort(orderBy: SortState | null): MembersSort {
	const sort = orderBy ? MEMBERS_COLUMN_SORT[orderBy.columnName] : undefined;
	if (!orderBy || !sort) {
		return { sort: MEMBERS_DEFAULT_SORT, order: MEMBERS_DEFAULT_ORDER };
	}
	return {
		sort,
		order:
			orderBy.order === 'asc'
				? TypesUserListOrderDTO.asc
				: TypesUserListOrderDTO.desc,
	};
}
