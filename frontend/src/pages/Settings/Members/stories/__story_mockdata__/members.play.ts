/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { MEMBERS_PAGE_SIZE } from 'container/MembersSettings/constants';
import { UserApiStatus } from 'container/MembersSettings/utils';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { getToastText } from '@/storybook/play/toastText';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	canInvite,
	canList,
	clickWhenEnabled,
	closeRoles,
	expectSearchEditable,
	findInviteRoleTriggers,
	membersMocks,
	offersRole,
	openMember,
	openResetLink,
	roleItemTestId,
	sendInvites,
	showsMemberDetails,
	untilLoaded,
} from '../Members.stories.mocks';
import { memberId, memberName, ROOT_MEMBER_INDEX } from './members';

interface PlayContext {
	canvasElement: HTMLElement;
	args: PageStoryArgs<typeof membersMocks>;
}

/**
 * The first pending member is named after the active count and sits on the first
 * page only while the active members leave room for it.
 */
const openFirstPendingMember = async ({
	canvasElement,
	args,
}: PlayContext): Promise<boolean> => {
	if (
		args.invited === 0 ||
		args.active >= MEMBERS_PAGE_SIZE ||
		!showsMemberDetails(args, memberId(args.active, UserApiStatus.PendingInvite))
	) {
		return false;
	}
	await openMember(canvasElement, new RegExp(memberName(args.active), 'i'));
	await screen.findByText(/invited on/i, undefined, untilLoaded);
	return true;
};

/** Jon Snow, the first active member, whose drawer the edit plays open. */
const showsJonSnow = (args: PlayContext['args']): boolean =>
	args.active > 0 && showsMemberDetails(args, memberId(0, UserApiStatus.Active));

/** Jon Snow is the newest member whatever their status, so the default sort lists them first. */
const listsJonSnow = (args: PlayContext['args']): boolean =>
	canList(args) &&
	args.dataState === 'loaded' &&
	args.active + args.invited + args.deleted > 0;

const findVisibleTooltip = (text: string): Promise<void> =>
	waitFor(
		() =>
			expect(
				screen
					.getAllByRole('tooltip')
					.find((tip) => tip.textContent?.includes(text)),
			).toBeVisible(),
		untilLoaded,
	);

export const hoverMemberEmail = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!listsJonSnow(args)) {
		return;
	}
	const [email] = await within(canvasElement).findAllByText(
		/^jon\.snow@/,
		undefined,
		untilLoaded,
	);

	await userEvent.hover(email);
	await findVisibleTooltip(email.textContent ?? '');
};

export const openFirstMember = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!listsJonSnow(args)) {
		return;
	}
	await openMember(canvasElement, /jon snow/i);
	await screen.findByText('Member Details', undefined, untilLoaded);
};

/** Deleted members follow the active and pending ones in the fixture's numbering. */
export const openDeletedMember = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	const index = args.active + args.invited;

	if (
		!canList(args) ||
		args.dataState !== 'loaded' ||
		args.deleted === 0 ||
		!showsMemberDetails(args, memberId(index, UserApiStatus.Deleted))
	) {
		return;
	}
	await openMember(canvasElement, new RegExp(memberName(index), 'i'));
	await screen.findByTestId('member-roles-locked', undefined, untilLoaded);
};

export const hoverRootUserRoles = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		!canList(args) ||
		args.dataState !== 'loaded' ||
		args.active <= ROOT_MEMBER_INDEX ||
		!showsMemberDetails(args, memberId(ROOT_MEMBER_INDEX, UserApiStatus.Active))
	) {
		return;
	}
	await openMember(
		canvasElement,
		new RegExp(memberName(ROOT_MEMBER_INDEX), 'i'),
	);
	await userEvent.hover(
		await screen.findByTestId('member-roles-locked', undefined, untilLoaded),
	);
	await findVisibleTooltip('not supported for the root user');
};

export const openPendingMember = async (
	context: PlayContext,
): Promise<void> => {
	await openFirstPendingMember(context);
};

export const openStatusChip = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canList(args)) {
		return;
	}
	await expectSearchEditable(canvasElement);
	await userEvent.click(
		within(within(canvasElement).getByTestId('members-filter-status')).getByRole(
			'combobox',
		),
	);
	await screen.findByTestId(
		'members-filter-status-option-deleted',
		undefined,
		untilLoaded,
	);
};

export const openEditMember = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsJonSnow(args)) {
		return;
	}
	await openMember(canvasElement, /jon snow/i);
	await screen.findByPlaceholderText(/enter name/i, undefined, untilLoaded);
};

export const confirmDeleteMember = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsJonSnow(args)) {
		return;
	}
	await openMember(canvasElement, /jon snow/i);
	await clickWhenEnabled(
		await screen.findByRole('button', { name: 'Delete Member' }, untilLoaded),
	);
	await screen.findByRole('alertdialog', { name: 'Delete Member' });
};

export const confirmRevokeInvite = async (
	context: PlayContext,
): Promise<void> => {
	if (!(await openFirstPendingMember(context))) {
		return;
	}
	await clickWhenEnabled(
		await screen.findByRole('button', { name: 'Revoke Invite' }, untilLoaded),
	);
	await screen.findByRole('alertdialog', { name: 'Revoke Invite' });
};

export const openRoleDropdown = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsJonSnow(args)) {
		return;
	}
	await openMember(canvasElement, /jon snow/i);
	await userEvent.click(
		await screen.findByTestId('member-roles-select', undefined, untilLoaded),
	);
	await screen.findByTestId(
		roleItemTestId('member-roles-select', 'oncall-responder'),
		undefined,
		untilLoaded,
	);
};

export const openInviteForm = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canInvite(args)) {
		return;
	}
	await clickWhenEnabled(
		await within(canvasElement).findByText(
			/invite member/i,
			undefined,
			untilLoaded,
		),
	);
	// The form opens with a row per seat, each carrying its own email field.
	await screen.findAllByTestId(/^invite-email-/, undefined, untilLoaded);
};

export const openInviteRoles = async (context: PlayContext): Promise<void> => {
	const { args } = context;

	if (!canInvite(args) || !offersRole(args, 'viewer')) {
		return;
	}
	await openInviteForm(context);
	const [trigger] = await findInviteRoleTriggers();

	await userEvent.click(trigger);
	await screen.findByTestId(
		roleItemTestId(trigger.dataset.testid ?? '', 'viewer'),
		undefined,
		untilLoaded,
	);
};

export const selectInviteRoles = async (
	context: PlayContext,
): Promise<void> => {
	const { args } = context;
	const roles = ['viewer', 'editor', 'oncall-responder'].filter((role) =>
		offersRole(args, role),
	);

	if (!canInvite(args) || roles.length === 0) {
		return;
	}
	await openInviteForm(context);
	const [trigger] = await findInviteRoleTriggers();
	const triggerTestId = trigger.dataset.testid ?? '';

	await userEvent.click(trigger);
	for (const role of roles) {
		await userEvent.click(
			await screen.findByTestId(
				roleItemTestId(triggerTestId, role),
				undefined,
				untilLoaded,
			),
		);
	}
	await closeRoles();
	await screen.findByTestId(
		`${triggerTestId}-chip-role-${roles[roles.length - 1]}`,
		undefined,
		untilLoaded,
	);
};

export const sendInvitesToast = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canInvite(args) || !offersRole(args, 'viewer')) {
		return;
	}
	await sendInvites(canvasElement, [
		'bran@nightswatch.io',
		'hodor@nightswatch.io',
	]);
	if (args.invite === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/invites sent successfully/i)).toBeVisible(),
		);
	}
};

export const sendPartialInvitesToast = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canInvite(args) || !offersRole(args, 'viewer')) {
		return;
	}
	await sendInvites(canvasElement, [
		'bran@nightswatch.io',
		'hodor@blocked.example',
	]);
	if (args.invite === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/some invites failed/i)).toBeVisible(),
		);
	}
};

export const saveMemberName = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsJonSnow(args)) {
		return;
	}
	await openMember(canvasElement, /jon snow/i);
	const name = await screen.findByPlaceholderText(
		/enter name/i,
		undefined,
		untilLoaded,
	);

	await waitFor(() => expect(name).toHaveValue('Jon Snow'), untilLoaded);
	await waitFor(() => expect(name).not.toBeDisabled(), untilLoaded);
	await userEvent.type(name, ' Targaryen');
	await clickWhenEnabled(
		await screen.findByRole(
			'button',
			{ name: 'Save Member Details' },
			untilLoaded,
		),
	);
	if (args.memberUpdate === 'success') {
		await waitFor(() =>
			expect(
				screen.getByText(/member details updated successfully/i),
			).toBeVisible(),
		);
	}
};

export const deleteMemberToast = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsJonSnow(args)) {
		return;
	}
	await openMember(canvasElement, /jon snow/i);
	await clickWhenEnabled(
		await screen.findByRole('button', { name: 'Delete Member' }, untilLoaded),
	);
	const dialog = await screen.findByRole('alertdialog', {
		name: 'Delete Member',
	});

	await userEvent.click(
		within(dialog).getByRole('button', { name: 'Delete Member' }),
	);
	if (args.memberDelete === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/member deleted successfully/i)).toBeVisible(),
		);
	}
};

export const revokeInviteToast = async (
	context: PlayContext,
): Promise<void> => {
	const { args } = context;

	if (!(await openFirstPendingMember(context))) {
		return;
	}
	await clickWhenEnabled(
		await screen.findByRole('button', { name: 'Revoke Invite' }, untilLoaded),
	);
	const dialog = await screen.findByRole('alertdialog', {
		name: 'Revoke Invite',
	});

	await userEvent.click(
		within(dialog).getByRole('button', { name: 'Revoke Invite' }),
	);
	if (args.memberDelete === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/invite revoked successfully/i)).toBeVisible(),
		);
	}
};

export const copyResetLink = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsJonSnow(args)) {
		return;
	}
	await openResetLink(canvasElement);
	await userEvent.click(
		await screen.findByRole('button', { name: /^copy$/i }, untilLoaded),
	);
	await screen.findByText(/reset link copied to clipboard/i);
};

export const copyInviteLink = async (context: PlayContext): Promise<void> => {
	if (!(await openFirstPendingMember(context))) {
		return;
	}
	await clickWhenEnabled(
		await screen.findByRole('button', { name: /invite link/i }, untilLoaded),
	);
	await userEvent.click(
		await screen.findByRole('button', { name: /^copy$/i }, untilLoaded),
	);
	await screen.findByText(/invite link copied to clipboard/i);
};

export const failResetLink = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsJonSnow(args)) {
		return;
	}
	await openResetLink(canvasElement);
	if (args.resetLink === 'no-token') {
		await waitFor(() =>
			expect(
				getToastText(/failed to generate password reset link/i),
			).toBeVisible(),
		);
	}
};
