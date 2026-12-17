import {
	TypesUserListOrderDTO,
	type TypesUserDTO,
	type TypesUserListSortDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { SorterResult, SortOrder } from 'antd/es/table/interface';
import type { MemberRow } from 'components/MembersTable/MembersTable';
import {
	reflectedValues,
	spliceClause,
	valuesClause,
} from 'components/ListFilter/dsl/filterQuery';
import { toISOString } from 'utils/app';

import {
	MEMBERS_COLUMN_SORT,
	MEMBERS_DEFAULT_ORDER,
	MEMBERS_DEFAULT_SORT,
} from './constants';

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
		email: user.email ?? '',
		status: toMemberStatus(user.status ?? ''),
		joinedOn: toISOString(user.createdAt),
		updatedAt: toISOString(user.updatedAt),
	};
}

// The statuses the filter shows for a query: its one top-level `status = x` or
// `status IN [...]` term, else none. Other operators are left to the box.
export function statusesOfQuery(query: string): string[] {
	return reflectedValues(query, 'status');
}

export function withStatuses(query: string, statuses: string[]): string {
	return spliceClause(query, 'status', valuesClause('status', statuses));
}

export interface MembersSort {
	sort: TypesUserListSortDTO;
	order: TypesUserListOrderDTO;
}

export function toColumnSortOrder(
	columnKey: string,
	sort: TypesUserListSortDTO,
	order: TypesUserListOrderDTO,
): SortOrder {
	if (MEMBERS_COLUMN_SORT[columnKey] !== sort) {
		return null;
	}
	return order === TypesUserListOrderDTO.asc ? 'ascend' : 'descend';
}

// A column with no API sort, or a cleared sort, falls back to the default.
export function toSortParams({
	columnKey,
	order,
}: SorterResult<MemberRow>): MembersSort {
	const sort =
		columnKey === undefined ? undefined : MEMBERS_COLUMN_SORT[String(columnKey)];
	if (!sort || !order) {
		return { sort: MEMBERS_DEFAULT_SORT, order: MEMBERS_DEFAULT_ORDER };
	}
	return {
		sort,
		order:
			order === 'ascend' ? TypesUserListOrderDTO.asc : TypesUserListOrderDTO.desc,
	};
}
