import type { MemberRow } from './MembersTable';

export const getMemberRowKey = (row: MemberRow): string => row.id;

export const getMemberRowTestId = (row: MemberRow): string =>
	`member-row-${row.id}`;
