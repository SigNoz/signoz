/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	TypesUserListDSLKeyDTO,
	type AuthtypesUserRoleDTO,
	type CreateUser201,
	type GetResetPasswordToken200,
	type GetUser200,
	type ListUsersV3200,
	type RenderErrorResponseDTO,
	type TypesUserDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	reflectedValues,
	spliceClause,
} from 'components/ListFilter/dsl/filterQuery';
import { MEMBERS_PAGE_SIZE } from 'container/MembersSettings/constants';
import { UserApiStatus } from 'container/MembersSettings/utils';
import { RoleType } from 'types/roles';

export const ACTIVE_MEMBER_MAX = 26;
export const INVITED_MEMBER_MAX = 6;
export const DELETED_MEMBER_MAX = 4;

const NAMES = [
	'Jon Snow',
	'Arya Stark',
	'Samwell Tarly',
	'Brienne of Tarth',
	'Davos Seaworth',
	'Missandei Naath',
	'Tormund Giantsbane',
	'Gilly Craster',
	'Podrick Payne',
	'Yara Greyjoy',
	'Grey Worm',
	'Beric Dondarrion',
	'Meera Reed',
	'Edd Tollett',
	'Alys Karstark',
	'Lyanna Mormont',
	'Gendry Baratheon',
	'Ellaria Sand',
	'Qyburn Maester',
	'Jaqen Hghar',
	'Osha Wildling',
	'Hot Pie',
	'Anguy Archer',
	'Jorah Mormont',
	'Rakharo Dothraki',
	'Doreah Lysene',
];

export const memberName = (index: number): string =>
	NAMES[index % NAMES.length];

const DAY = 24 * 60 * 60 * 1000;

/** Fixed epoch so the "joined on" column does not move between renders. */
const JOINED_AT = Date.UTC(2026, 2, 3, 8, 0);

const emailFor = (name: string): string =>
	`${name.toLowerCase().replace(/[^a-z]+/g, '.')}@nightswatch.io`;

/** Every workspace has one root user; not Jon Snow, so the edit stories stay editable. */
export const ROOT_MEMBER_INDEX = 1;

export const memberId = (index: number, status: UserApiStatus): string =>
	`user-${status}-${index}`;

const user = (index: number, status: UserApiStatus): TypesUserDTO => {
	const name = NAMES[index % NAMES.length];

	return {
		id: memberId(index, status),
		displayName: name,
		email: emailFor(name),
		orgId: 'story-org',
		isRoot: status === UserApiStatus.Active && index === ROOT_MEMBER_INDEX,
		status,
		createdAt: new Date(JOINED_AT - index * DAY).toISOString(),
		updatedAt: new Date(JOINED_AT - index * DAY + 3600_000).toISOString(),
	};
};

interface MemberCounts {
	active: number;
	invited: number;
	deleted: number;
}

const SORTABLE: Record<string, (row: TypesUserDTO) => string> = {
	created_at: (row) => row.createdAt ?? '',
	updated_at: (row) => row.updatedAt ?? '',
	name: (row) => row.displayName ?? '',
	email: (row) => row.email ?? '',
};

/**
 * The list as the API answers it: filter, sort and paging run on the server, so
 * the story narrows the rows rather than handing back all of them. Of the DSL
 * only a top-level status `=` / `IN` term and free text are honoured, which is
 * what the status chip and a bare search produce.
 */
export const usersPage = (
	{ active, invited, deleted }: MemberCounts,
	params: URLSearchParams,
): ListUsersV3200 => {
	const dsl = params.get('query') ?? '';
	const statuses = reflectedValues(dsl, 'status');
	const text = spliceClause(dsl, 'status', null)
		.replace(/^'(.*)'$/, '$1')
		.trim()
		.toLowerCase();
	const sortBy =
		SORTABLE[params.get('sort') ?? 'created_at'] ?? SORTABLE.created_at;
	const direction = params.get('order') === 'asc' ? 1 : -1;
	const limit = Number(params.get('limit')) || MEMBERS_PAGE_SIZE;
	const offset = Number(params.get('offset')) || 0;

	const matched = [
		...Array.from({ length: active }, (_, index) =>
			user(index, UserApiStatus.Active),
		),
		...Array.from({ length: invited }, (_, index) =>
			user(index + active, UserApiStatus.PendingInvite),
		),
		...Array.from({ length: deleted }, (_, index) =>
			user(index + active + invited, UserApiStatus.Deleted),
		),
	]
		.filter(
			(row) =>
				(statuses.length === 0 || statuses.includes(row.status ?? '')) &&
				(!text ||
					(row.displayName ?? '').toLowerCase().includes(text) ||
					(row.email ?? '').toLowerCase().includes(text)),
		)
		.sort((a, b) => sortBy(a).localeCompare(sortBy(b)) * direction);

	return {
		status: 'success',
		data: {
			users: matched.slice(offset, offset + limit),
			total: matched.length,
			reservedKeywords: Object.values(TypesUserListDSLKeyDTO),
		},
	};
};

export const queryRejectedError = (): RenderErrorResponseDTO => ({
	status: 'error',
	error: {
		code: 'user_list_filter_invalid',
		type: 'invalid_input',
		message: 'invalid filter query: unknown key "team"',
		url: '',
		errors: [],
		suggestions: [],
	},
});

const userRole = (userId: string): AuthtypesUserRoleDTO => ({
	id: `user-role-${userId}`,
	userId,
	roleId: 'role-editor',
	role: {
		id: 'role-editor',
		name: 'editor',
		description: 'Can create and change dashboards, alerts and views.',
		orgId: 'story-org',
		type: RoleType.MANAGED,
		transactionGroups: [],
	},
	createdAt: new Date(JOINED_AT).toISOString(),
	updatedAt: new Date(JOINED_AT).toISOString(),
});

/**
 * The drawer reads the member's roles off the user record rather than a roles
 * endpoint, and the join-row id is what a role removal is keyed on.
 */
export const userDetailResponse = (id: string): GetUser200 => {
	const index = Number.parseInt(id.split('-').pop() ?? '0', 10);
	const status = id.includes(UserApiStatus.PendingInvite)
		? UserApiStatus.PendingInvite
		: id.includes(UserApiStatus.Deleted)
			? UserApiStatus.Deleted
			: UserApiStatus.Active;

	return {
		status: 'success',
		data: { ...user(index, status), userRoles: [userRole(id)] },
	};
};

export const RESET_TOKEN_STATES = ['valid', 'expired'] as const;

export type ResetTokenState = (typeof RESET_TOKEN_STATES)[number];

/**
 * An invite is a reset-password token with an expiry: past it, the drawer offers
 * a new link instead of the one that was mailed out.
 */
export const resetPasswordTokenResponse = (
	state: ResetTokenState,
): GetResetPasswordToken200 => ({
	status: 'success',
	data: {
		id: 'reset-token-1',
		passwordId: 'password-1',
		token: 'storybook-invite-token',
		expiresAt: new Date(
			state === 'expired' ? JOINED_AT - DAY : Date.now() + 3 * DAY,
		).toISOString(),
	},
});

export const createdUserResponse = (): CreateUser201 => ({
	status: 'success',
	data: { id: 'user-active-new' },
});

export const RESET_LINK_OUTCOMES = [
	'success',
	'no-token',
	'loading',
	'error',
] as const;

export type ResetLinkOutcome = (typeof RESET_LINK_OUTCOMES)[number];

/** A reset-token response that carries no token, which the drawer reports as a failure. */
export const emptyResetTokenResponse = (): GetResetPasswordToken200 => ({
	status: 'success',
	data: {
		id: 'reset-token-1',
		passwordId: 'password-1',
		token: '',
		expiresAt: new Date(JOINED_AT).toISOString(),
	},
});

/** An invite for an address the backend refuses, to leave a batch half sent. */
export const BLOCKED_INVITE_DOMAIN = 'blocked.example';
