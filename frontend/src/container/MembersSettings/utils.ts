import type { TypesUserDTO } from 'api/generated/services/sigNoz.schemas';
import type { MemberRow } from 'components/MembersTable/MembersTable';
import {
	reflectedValues,
	spliceClause,
	valuesClause,
} from 'components/ListFilter/dsl/filterQuery';
import { toISOString } from 'utils/app';

export enum FilterMode {
	All = 'all',
	Invited = 'invited',
	Deleted = 'deleted',
}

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
