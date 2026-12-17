import { clause } from 'components/ListFilter/dsl/filterQuery';
import type { DslGrammar } from 'components/ListFilter/dsl/types';

import { UserApiStatus } from './utils';

export const MEMBERS_DSL_GRAMMAR = {
	fields: [
		{ key: 'name', type: 'string' },
		{ key: 'email', type: 'string' },
		{
			key: 'status',
			type: 'enum',
			values: ['active', 'pending_invite', 'deleted'],
		},
		{ key: 'created_at', type: 'timestamp' },
		{ key: 'updated_at', type: 'timestamp' },
	],
	dynamicKey: { detail: 'field', prefix: '' },
} as const satisfies DslGrammar;

// The list opens on current and invited members; the clause sits in the box so it can be edited away.
export const MEMBERS_DEFAULT_QUERY = clause('status', 'IN', [
	UserApiStatus.Active,
	UserApiStatus.PendingInvite,
]);

export const MEMBERS_STATUS_OPTIONS = [
	{ value: UserApiStatus.Active, label: 'Active' },
	{ value: UserApiStatus.PendingInvite, label: 'Invited' },
	{ value: UserApiStatus.Deleted, label: 'Deleted' },
];
