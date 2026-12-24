/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, waitFor, within } from 'storybook/test';

import {
	expectDenied,
	findInCanvas,
	findInDrawer,
	openMemberDrawer,
} from './membersAuthz';
import {
	expectSearchEditable,
	type MembersArgs,
	openMember,
	untilLoaded,
} from '../Members.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: MembersArgs;
}

export const expectListDenied = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await within(canvasElement).findByText(
		/is not authorized/,
		undefined,
		untilLoaded,
	);
	await expectSearchEditable(canvasElement, false);
	await expectDenied(
		within(await findInCanvas(canvasElement, 'members-filter-status')).getByRole(
			'combobox',
		),
	);
};

export const expectInviteDenied = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await expectDenied(await findInCanvas(canvasElement, 'invite-member-btn'));
};

export const expectReadDenied = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await openMember(canvasElement, /jon snow/i);
	await screen.findByText(/is not authorized/, undefined, untilLoaded);
	await waitFor(() =>
		expect(screen.queryByPlaceholderText(/enter name/i)).not.toBeInTheDocument(),
	);
};

export const expectUpdateDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.memberDetail !== 'loaded') {
		return;
	}
	await openMemberDrawer(canvasElement);
	await expectDenied(
		await screen.findByPlaceholderText(/enter name/i, undefined, untilLoaded),
	);
	await expectDenied(await findInDrawer('member-save-btn'));
};

export const expectDeleteDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.memberDetail !== 'loaded') {
		return;
	}
	await openMemberDrawer(canvasElement);
	await expectDenied(await findInDrawer('member-delete-btn'));
};

export const expectResetLinkDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.memberDetail !== 'loaded') {
		return;
	}
	await openMemberDrawer(canvasElement);
	await expectDenied(await findInDrawer('member-reset-link-btn'));
};

export const expectInviteLinkDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.memberDetail !== 'loaded') {
		return;
	}
	await openMemberDrawer(canvasElement, /podrick payne/i);
	await expectDenied(await findInDrawer('member-reset-link-btn'));
};

export const expectPasswordListDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.memberDetail !== 'loaded') {
		return;
	}
	await openMemberDrawer(canvasElement, /podrick payne/i);
	const button = await findInDrawer('member-reset-link-btn');
	await waitFor(
		() =>
			expect(button.getAttribute('data-denied-permissions')).toContain(
				'list||__||factor-password',
			),
		untilLoaded,
	);
	await expectDenied(button);
	await expect(button).toHaveTextContent('Invite Link Unavailable');
};

export const expectInviteOpen = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await expectDenied(
		await findInCanvas(canvasElement, 'invite-member-btn'),
		false,
	);
};
