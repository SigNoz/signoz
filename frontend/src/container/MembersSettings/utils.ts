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

import { MEMBERS_COLUMN_SORT } from './constants';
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

// The statuses the filter shows for a query: its one top-level `status = x` or
// `status IN [...]` term, else none. Other operators are left to the box.
export function statusesOfQuery(query: string): string[] {
	return reflectedValues(query, 'status');
}

export function withStatuses(query: string, statuses: string[]): string {
	return spliceClause(query, 'status', valuesClause('status', statuses));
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

// Throws on a table set up to send a sort the API can't take.
export function toSortParams({
	columnKey,
	order,
}: SorterResult<MemberRow>): MembersSort {
	const sort =
		columnKey === undefined ? undefined : MEMBERS_COLUMN_SORT[String(columnKey)];
	if (!sort) {
		throw new Error(
			`Column "${String(columnKey)}" is sortable but has no entry in MEMBERS_COLUMN_SORT`,
		);
	}
	if (!order) {
		throw new Error(
			'The members sort was cleared; SORT_DIRECTIONS must not allow it',
		);
	}
	return {
		sort,
		order:
			order === 'ascend' ? TypesUserListOrderDTO.asc : TypesUserListOrderDTO.desc,
	};
}
