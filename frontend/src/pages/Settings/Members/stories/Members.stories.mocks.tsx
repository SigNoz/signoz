/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import ROUTES from 'constants/routes';
import {
	buildUserReadPermission,
	UserCreatePermission,
	UserListPermission,
} from 'lib/authz/hooks/useAuthZ/permissions/user.permissions';
import { handleInternalServerError } from 'mocks-server/utils';
import { rest } from 'msw';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { grantsAll } from '@/storybook/access/access';
import { choiceControl, countControl } from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import {
	RESPONSE_STATES,
	type ResponseState,
	respondWith,
} from '@/storybook/runtime/responseState';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	ACTIVE_MEMBER_MAX,
	BLOCKED_INVITE_DOMAIN,
	createdUserResponse,
	emptyResetTokenResponse,
	queryRejectedError,
	RESET_LINK_OUTCOMES,
	type ResetLinkOutcome,
	DELETED_MEMBER_MAX,
	INVITED_MEMBER_MAX,
	RESET_TOKEN_STATES,
	type ResetTokenState,
	resetPasswordTokenResponse,
	userDetailResponse,
	usersPage,
} from './__story_mockdata__/members';

import {
	MUTATION_OUTCOMES,
	type MutationOutcome,
	mutationResolver,
	mutationResponse,
} from '../../stories/__story_mockdata__/mutationOutcome';
import {
	CUSTOM_ROLE_MAX,
	rolesListResponse,
} from '../../stories/__story_mockdata__/roles';

const LIST = 'Members · list';
const INVITES = 'Members · invites';
const DRAWER = 'Members · drawer';

const USERS_URL = 'http://localhost/api/v3/users';

export const usersLoadError = rest.get(USERS_URL, handleInternalServerError);

export const queryRejected = rest.get(USERS_URL, (_req, res, ctx) =>
	res(ctx.status(400), ctx.json(queryRejectedError())),
);

export const membersMocks = defineStoryMocks({
	controls: {
		active: countControl('Active members', {
			group: LIST,
			description:
				'The table pages at twenty, so a longer list shows the pager. Search, the status filter, sort and paging are answered the way the API does, one page at a time.',
			value: 8,
			max: ACTIVE_MEMBER_MAX,
		}),
		invited: countControl('Pending invites', {
			group: LIST,
			value: 3,
			max: INVITED_MEMBER_MAX,
		}),
		deleted: countControl('Deleted members', {
			group: LIST,
			value: 1,
			max: DELETED_MEMBER_MAX,
		}),
		roles: countControl('Assignable custom roles', {
			group: LIST,
			description:
				'Custom roles the drawer offers on top of the three managed ones.',
			value: 3,
			max: CUSTOM_ROLE_MAX,
		}),
		inviteToken: choiceControl<ResetTokenState>('Invite link', {
			group: INVITES,
			description:
				"Whether the link mailed to a pending member is still good. Expired swaps the drawer's copy action for a new-link one.",
			options: RESET_TOKEN_STATES,
			value: 'valid',
		}),
		invite: choiceControl<MutationOutcome>('Sending invites', {
			group: INVITES,
			description: `How each invite answers. An address on ${BLOCKED_INVITE_DOMAIN} is always refused, which leaves a batch half sent. \`success\` raises the "Invites sent" toast, \`loading\` never answers, \`error\` refuses every invite.`,
			options: MUTATION_OUTCOMES,
			value: 'success',
		}),
		memberDetail: choiceControl<ResponseState>('Loading the member', {
			group: DRAWER,
			description:
				'How the GET behind the drawer answers, apart from the page-wide State control. `loading` holds the drawer on its skeleton.',
			options: RESPONSE_STATES,
			value: 'loaded',
		}),
		memberUpdate: choiceControl<MutationOutcome>('Saving the member', {
			group: DRAWER,
			description:
				'How the PATCH behind "Save Member Details" answers. `success` raises the "Member details updated" toast, `loading` leaves the button spinning, `error` lists the failure in the drawer.',
			options: MUTATION_OUTCOMES,
			value: 'success',
		}),
		memberDelete: choiceControl<MutationOutcome>('Deleting the member', {
			group: DRAWER,
			description:
				'How the DELETE behind the confirmation answers. `success` raises the "Member deleted" or "Invite revoked" toast, `loading` leaves the button busy, `error` opens the error modal.',
			options: MUTATION_OUTCOMES,
			value: 'success',
		}),
		resetLink: choiceControl<ResetLinkOutcome>('Generating a link', {
			group: DRAWER,
			description:
				'How the POST behind the reset or invite link answers. `success` opens the dialog whose copy button raises the toast, `no-token` raises the "Failed to generate" toast, `loading` never answers, `error` opens the error modal.',
			options: RESET_LINK_OUTCOMES,
			value: 'success',
		}),
	},
	handlers: (values, response) => [
		rest.get(
			USERS_URL,
			response.json((req) =>
				usersPage(
					{
						active: values.active,
						invited: values.invited,
						deleted: values.deleted,
					},
					req.url.searchParams,
				),
			),
		),

		rest.post('http://localhost/api/v2/users', async (req, res, ctx) => {
			const { email } = (await req.json()) as { email?: string };

			if (String(email).endsWith(BLOCKED_INVITE_DOMAIN)) {
				return res(
					ctx.status(409),
					ctx.json({
						status: 'error',
						error: { code: 'already_exists', message: 'User already exists' },
					}),
				);
			}

			return mutationResponse(values.invite, createdUserResponse(), res, ctx);
		}),

		rest.get(
			'http://localhost/api/v2/users/:id/reset_password_tokens',
			response.json(() => resetPasswordTokenResponse(values.inviteToken)),
		),

		rest.put(
			'http://localhost/api/v2/users/:id/reset_password_tokens',
			mutationResolver(
				values.resetLink === 'no-token' ? 'success' : values.resetLink,
				values.resetLink === 'no-token'
					? emptyResetTokenResponse()
					: resetPasswordTokenResponse('valid'),
			),
		),

		rest.get(
			'http://localhost/api/v2/users/:id',
			respondWith(values.memberDetail, (req) =>
				userDetailResponse(String(req.params.id)),
			),
		),

		rest.put(
			'http://localhost/api/v2/users/:id',
			mutationResolver(values.memberUpdate),
		),

		rest.delete(
			'http://localhost/api/v2/users/:id',
			mutationResolver(values.memberDelete),
		),

		rest.post(
			'http://localhost/api/v2/user_roles',
			response.json(() => ({ status: 'success', data: { id: 'user-role-new' } })),
		),

		rest.delete(
			'http://localhost/api/v2/user_roles/:id',
			response.json(() => ({ status: 'success', data: null })),
		),

		rest.get(
			'http://localhost/api/v1/roles',
			response.json(() => rolesListResponse(values.roles)),
		),
	],
	config: () => ({ route: ROUTES.MEMBERS_SETTINGS }),
});

export type MembersArgs = PageStoryArgs<typeof membersMocks>;

/** `AuthZButton` leaves Invite member enabled when the check itself fails. */
export const canInvite = (args: MembersArgs): boolean =>
	args.authzState === 'error' || grantsAll(args, UserCreatePermission);

/** The list and its filters load when the check itself fails, as Invite member does. */
export const canList = (args: MembersArgs): boolean =>
	args.authzState === 'error' || grantsAll(args, UserListPermission);

/** The drawer shows a member's details once their read check and record have answered. */
export const showsMemberDetails = (args: MembersArgs, id: string): boolean =>
	args.memberDetail === 'loaded' && grantsAll(args, buildUserReadPermission(id));

/** The roles dropdown lists what the roles endpoint answers, which State holds back or fails. */
export const offersRole = (args: MembersArgs, role: string): boolean =>
	args.dataState === 'loaded' &&
	rolesListResponse(args.roles).data.some((listed) => listed.name === role);

/** The table fetches before it renders a row, which outlasts the 1s default. */
export const untilLoaded = { timeout: 15_000 };

/** The filter box is a CodeMirror editor: its content says whether it takes input. */
const searchContent = (canvasElement: HTMLElement): HTMLElement => {
	const content = within(canvasElement)
		.getByTestId('members-list-search')
		.querySelector<HTMLElement>('.cm-content');
	if (!content) {
		throw new Error('the members filter box has not rendered');
	}
	return content;
};

export const expectSearchEditable = (
	canvasElement: HTMLElement,
	editable = true,
): Promise<void> =>
	waitFor(
		() =>
			expect(searchContent(canvasElement)).toHaveAttribute(
				'contenteditable',
				String(editable),
			),
		untilLoaded,
	);

/** A permission-gated control ignores a click until its check has resolved. */
export const clickWhenEnabled = async (element: HTMLElement): Promise<void> => {
	const control = element.closest('button') ?? element;

	await waitFor(
		() => expect(control).not.toHaveAttribute('aria-disabled', 'true'),
		untilLoaded,
	);
	await userEvent.click(element);
};

/**
 * The click handler sits on the row rather than the cell, and the header row
 * resolves before the body has one: wait on a cell, then click the row it is in.
 */
export const openMember = async (
	canvasElement: HTMLElement,
	name: RegExp,
): Promise<void> => {
	const cell = await within(canvasElement).findByText(
		name,
		undefined,
		untilLoaded,
	);

	await userEvent.click(cell.closest('tr') as HTMLElement);
};

export const roleItemTestId = (triggerTestId: string, role: string): string =>
	`${triggerTestId}-item-role-${role}`;

export const openInviteForm = async (
	canvasElement: HTMLElement,
): Promise<void> => {
	await clickWhenEnabled(
		await within(canvasElement).findByText(
			/invite member/i,
			undefined,
			untilLoaded,
		),
	);
	// The form opens with a row per seat, each carrying its own email field.
	await screen.findAllByTestId(
		/^invite-email-.+-field$/,
		undefined,
		untilLoaded,
	);
};

/** One roles dropdown per invite row, in row order. */
export const findInviteRoleTriggers = (): Promise<HTMLElement[]> =>
	screen.findAllByTestId(/^invite-role-[0-9a-f-]{36}$/, undefined, untilLoaded);

/** A click on the label closes the dropdown, where Escape would close the dialog too. */
export const closeRoles = async (): Promise<void> => {
	await userEvent.click(await screen.findByText('Email address'));
};

const pickRole = async (index: number): Promise<void> => {
	const trigger = (await findInviteRoleTriggers())[index];

	await userEvent.click(trigger);
	await userEvent.click(
		await screen.findByTestId(
			roleItemTestId(trigger.dataset.testid ?? '', 'viewer'),
			undefined,
			untilLoaded,
		),
	);
	await closeRoles();
};

export const sendInvites = async (
	canvasElement: HTMLElement,
	emails: string[],
): Promise<void> => {
	await openInviteForm(canvasElement);
	const fields = await screen.findAllByTestId(
		/^invite-email-.+-field$/,
		undefined,
		untilLoaded,
	);

	for (const [index, email] of emails.entries()) {
		await userEvent.type(fields[index], email);
		await pickRole(index);
	}
	await clickWhenEnabled(
		await screen.findByRole(
			'button',
			{ name: 'Invite Team Members' },
			untilLoaded,
		),
	);
};

export const openResetLink = async (
	canvasElement: HTMLElement,
): Promise<void> => {
	await openMember(canvasElement, /jon snow/i);
	await clickWhenEnabled(
		await screen.findByRole(
			'button',
			{ name: 'Generate Password Reset Link' },
			untilLoaded,
		),
	);
};
