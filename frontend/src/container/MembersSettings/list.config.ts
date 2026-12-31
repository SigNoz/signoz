import { TypesUserListDSLKeyDTO } from 'api/generated/services/sigNoz.schemas';
import { clause } from 'components/ListFilter/dsl/filterQuery';
import type { DslGrammar } from 'components/ListFilter/dsl/types';

import { UserApiStatus } from './utils';

export const MEMBERS_DSL_GRAMMAR = {
	fields: [
		{ key: TypesUserListDSLKeyDTO.name, type: 'string' },
		{ key: TypesUserListDSLKeyDTO.email, type: 'string' },
		{
			key: TypesUserListDSLKeyDTO.status,
			type: 'enum',
			values: Object.values(UserApiStatus),
		},
		{ key: TypesUserListDSLKeyDTO.created_at, type: 'timestamp' },
		{ key: TypesUserListDSLKeyDTO.updated_at, type: 'timestamp' },
	],
	dynamicKey: { detail: 'field', prefix: '' },
} as const satisfies DslGrammar;

// The list opens on current and invited members; the clause sits in the box so it can be edited away.
export const MEMBERS_DEFAULT_QUERY = clause(
	TypesUserListDSLKeyDTO.status,
	'IN',
	[UserApiStatus.Active, UserApiStatus.PendingInvite],
);

export const MEMBERS_STATUS_OPTIONS = [
	{ value: UserApiStatus.Active, label: 'Active' },
	{ value: UserApiStatus.PendingInvite, label: 'Invited' },
	{ value: UserApiStatus.Deleted, label: 'Deleted' },
];
