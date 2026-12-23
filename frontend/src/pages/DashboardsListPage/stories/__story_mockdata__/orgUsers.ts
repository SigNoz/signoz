/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	type ListUsersV3200,
	type TypesUserDTO,
	TypesUserListDSLKeyDTO,
} from 'api/generated/services/sigNoz.schemas';
import { createAppContextMock } from 'tests/fixtures/appContextMock';
import { USER_ROLES } from 'types/roles';

/**
 * The address the providers sign in as, so a "mine" view matches rows created
 * by it.
 */
export const STORY_USER_EMAIL = createAppContextMock(USER_ROLES.ADMIN).user
	.email;

export const TEAMMATE_EMAILS = [
	'ada@signoz.io',
	'grace@signoz.io',
	'linus@signoz.io',
] as const;

const orgUser = (
	id: string,
	email: string,
	displayName: string,
): TypesUserDTO => ({
	id,
	email,
	displayName,
	orgId: 'story-org',
	isRoot: false,
	status: 'active',
	createdAt: '2026-01-01T00:00:00.000Z',
	updatedAt: '2026-01-01T00:00:00.000Z',
});

const ORG_USERS: TypesUserDTO[] = [
	orgUser('storybook-user-me', STORY_USER_EMAIL, 'John Doe'),
	...TEAMMATE_EMAILS.map((email, index) =>
		orgUser(
			`storybook-user-${index + 1}`,
			email,
			email.split('@')[0].replace(/^./, (c) => c.toUpperCase()),
		),
	),
];

// The Created-by search sends its text as the first quoted value of `query`;
// matching it against name or email is all the dropdown needs.
const searchText = (query: string | null): string =>
	(query?.match(/'((?:\\'|[^'])*)'/)?.[1] ?? '')
		.replace(/\\'/g, "'")
		.toLowerCase();

export const orgUsersResponse = (params: URLSearchParams): ListUsersV3200 => {
	const text = searchText(params.get('query'));
	const matched = ORG_USERS.filter(
		(user) =>
			!text ||
			user.email.toLowerCase().includes(text) ||
			user.displayName.toLowerCase().includes(text),
	).sort((a, b) => a.email.localeCompare(b.email));
	if (params.get('order') === 'desc') {
		matched.reverse();
	}
	const offset = Number(params.get('offset') ?? 0);
	const limit = Number(params.get('limit') ?? 20);
	return {
		status: 'success',
		data: {
			users: matched.slice(offset, offset + limit),
			total: matched.length,
			reservedKeywords: Object.values(TypesUserListDSLKeyDTO),
		},
	};
};
