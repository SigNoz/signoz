/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import type { AccountArgs } from '../Account.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: AccountArgs;
}

/** The page fetches before it renders a control, which outlasts the 1s default. */
const untilLoaded = { timeout: 15_000 };

const CURRENT_PASSWORD = 'old-password-1';
const NEW_PASSWORD = 'new-password-2';

/** Opens the modal and waits out its fade, so the shot never catches it half drawn. */
const openUpdateName = async (
	canvasElement: HTMLElement,
): Promise<HTMLElement> => {
	await userEvent.click(
		await within(canvasElement).findByText(
			/update name/i,
			undefined,
			untilLoaded,
		),
	);
	const input = await screen.findByPlaceholderText(
		/e\.g\. john doe/i,
		undefined,
		untilLoaded,
	);

	await waitFor(() => expect(input).toBeVisible());

	return input;
};

const openResetPassword = async (
	canvasElement: HTMLElement,
): Promise<HTMLElement> => {
	await userEvent.click(
		await within(canvasElement).findByText(
			/reset password/i,
			undefined,
			untilLoaded,
		),
	);
	const current = await screen.findByTestId(
		'current-password-textbox',
		undefined,
		untilLoaded,
	);

	await waitFor(() => expect(current).toBeVisible());

	return current;
};

const fillPasswords = async (
	canvasElement: HTMLElement,
	newPassword: string,
): Promise<void> => {
	await userEvent.type(await openResetPassword(canvasElement), CURRENT_PASSWORD);
	await userEvent.type(screen.getByTestId('new-password-textbox'), newPassword);
};

/** Off either way a button library turns one off: the attribute or the ARIA state. */
const isOff = (button: HTMLElement): boolean =>
	button.hasAttribute('disabled') ||
	button.getAttribute('aria-disabled') === 'true';

/** Spinning either way a button library shows a pending request: its class or `aria-busy`. */
const isBusy = (button: HTMLElement): boolean =>
	button.classList.contains('ant-btn-loading') ||
	button.getAttribute('aria-busy') === 'true';

/** A request left pending spins the button and locks every field it sent. */
const expectSaving = async (
	button: HTMLElement,
	fields: HTMLElement[],
): Promise<void> => {
	await waitFor(() => {
		expect(isBusy(button)).toBe(true);
		fields.forEach((field) => expect(field).toBeDisabled());
	});
};

export const showUpdateName = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await openUpdateName(canvasElement);
};

export const showResetPassword = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await openResetPassword(canvasElement);
	await screen.findByText(/current password/i, undefined, untilLoaded);
};

export const saveName = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	const input = await openUpdateName(canvasElement);

	await userEvent.clear(input);
	await userEvent.type(input, 'Jon Targaryen');
	const save = await screen.findByTestId('update-name-btn');

	await userEvent.click(save);
	if (args.nameUpdate === 'loading') {
		await expectSaving(save, [input]);
	}
	if (args.nameUpdate === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/name updated successfully/i)).toBeVisible(),
		);
	}
};

export const savePassword = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	await fillPasswords(canvasElement, NEW_PASSWORD);
	const save = await screen.findByTestId('reset-password-btn');

	await userEvent.click(save);
	if (args.passwordUpdate === 'loading') {
		await expectSaving(save, [
			screen.getByTestId('current-password-textbox'),
			screen.getByTestId('new-password-textbox'),
		]);
	}
	if (args.passwordUpdate === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/password updated successfully/i)).toBeVisible(),
		);
	}
};

export const fillDifferentPasswords = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await fillPasswords(canvasElement, NEW_PASSWORD);
	await waitFor(() =>
		expect(isOff(screen.getByTestId('reset-password-btn'))).toBe(false),
	);
};

export const reuseCurrentPassword = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await fillPasswords(canvasElement, CURRENT_PASSWORD);
	await screen.findByText(/new password must be different/i);
	await expect(isOff(screen.getByTestId('reset-password-btn'))).toBe(true);
};

export const revealCurrentPassword = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const current = await openResetPassword(canvasElement);

	await userEvent.type(current, CURRENT_PASSWORD);
	await userEvent.click(
		within(
			current.closest('.current-password-input') as HTMLElement,
		).getByLabelText(/eye/i),
	);
	await waitFor(() => expect(current).toHaveAttribute('type', 'text'));
};
