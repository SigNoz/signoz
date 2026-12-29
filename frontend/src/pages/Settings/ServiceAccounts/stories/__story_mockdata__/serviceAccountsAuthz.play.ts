/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, waitFor, within } from 'storybook/test';

import {
	canAddKey,
	canCreateAccount,
	canDeleteAccount,
	canListAccounts,
	canListKeys,
	canReadAccount,
	canRenameAccount,
	canRevokeKey,
	canSaveAccount,
	canUpdateKey,
	isDeletedAccount,
	type ServiceAccountsArgs,
} from '../ServiceAccounts.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: ServiceAccountsArgs;
}

const ACCOUNT = 'service-account-0';
const ACCOUNT_NAME = 'ci-pipeline';
const KEY = 'factor-api-key-0';

const untilLoaded = { timeout: 15_000 };

const settled = (args: ServiceAccountsArgs): boolean =>
	args.authzState === 'loaded' && args.dataState === 'loaded';

/** A deleted account opens read-only, with its footer and key actions gone. */
const drawerIsLive = (args: ServiceAccountsArgs): boolean =>
	settled(args) && !isDeletedAccount(ACCOUNT, args.accounts);

const hasKeys = (args: ServiceAccountsArgs): boolean =>
	drawerIsLive(args) && canListKeys(args) && args.keys > 0;

const isOff = (element: HTMLElement): boolean =>
	element.hasAttribute('disabled') ||
	element.getAttribute('aria-disabled') === 'true' ||
	element.getAttribute('data-disabled') === 'true';

/** An `AuthZButton` marks itself busy until its check answers. */
const isPending = (element: HTMLElement): boolean =>
	element.getAttribute('aria-busy') === 'true';

interface GateOptions {
	/** The page turns the control off for another reason too, such as Save on an untouched form. */
	offAnyway?: boolean;
}

/**
 * Once the check answers, a denied control names what it is missing and is
 * turned off, and an allowed one can be used. The message alone is not enough:
 * the page reads the same either way. The control is looked up on every try:
 * a denied one remounts inside its tooltip, so an early lookup goes stale.
 */
const expectGate = (
	locate: () => HTMLElement,
	allowed: boolean,
	{ offAnyway = false }: GateOptions = {},
): Promise<void> =>
	waitFor(async () => {
		const element = locate();

		await expect(isPending(element)).toBe(false);
		if (allowed) {
			await expect(element).not.toHaveAttribute('data-denied-permissions');
			if (!offAnyway) {
				await expect(isOff(element)).toBe(false);
			}
			return;
		}
		await expect(element).toHaveAttribute('data-denied-permissions');
		await expect(isOff(element)).toBe(true);
	}, untilLoaded);

const UNTOUCHED_FORM: GateOptions = { offAnyway: true };

/** `@signozhq/ui` Input takes the denial on its wrapper, not the `<input>`. */
const nameField = (): HTMLElement => {
	const field = screen
		.getByPlaceholderText('Enter name')
		.closest<HTMLElement>('[data-slot="input"]');
	if (!field) {
		throw new Error('the name input has no wrapper yet');
	}
	return field;
};

const findDenialFor = (root: HTMLElement, kind: string): Promise<void> =>
	waitFor(
		() =>
			expect(
				within(root)
					.getAllByTestId('permission-denied-callout')
					.some((callout) => callout.textContent?.includes(kind)),
			).toBe(true),
		untilLoaded,
	);

export const checkListAccess = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!settled(args)) {
		return;
	}
	const canvas = within(canvasElement);
	const allowed = canListAccounts(args);

	await expectGate(() => canvas.getByTestId('sa-search-zone'), allowed);
	await expectGate(() => canvas.getByTestId('sa-filter-zone'), allowed);

	if (allowed) {
		if (args.accounts > 0) {
			await canvas.findByText(ACCOUNT_NAME, undefined, untilLoaded);
		}
		return;
	}
	await findDenialFor(canvasElement, 'serviceaccount');
	await expect(canvas.queryByText(ACCOUNT_NAME)).toBeNull();
};

export const checkCreateAccess = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!settled(args)) {
		return;
	}
	await expectGate(
		() => within(canvasElement).getByTestId('new-sa-btn'),
		canCreateAccount(args),
	);
};

export const checkCreateDialogAccess = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!settled(args)) {
		return;
	}
	const allowed = canCreateAccount(args);

	await expectGate(
		() => screen.getByTestId('create-sa-submit-btn'),
		allowed,
		UNTOUCHED_FORM,
	);
	if (allowed) {
		await screen.findByTestId('create-sa-name-input', undefined, untilLoaded);
		return;
	}
	await findDenialFor(document.body, 'serviceaccount');
	await expect(screen.queryByTestId('create-sa-name-input')).toBeNull();
};

export const checkReadAccess = async ({ args }: PlayContext): Promise<void> => {
	if (!drawerIsLive(args)) {
		return;
	}
	await expectGate(
		() => screen.getByTestId('sa-save-btn'),
		canSaveAccount(args, ACCOUNT),
		UNTOUCHED_FORM,
	);

	if (canReadAccount(args, ACCOUNT)) {
		await screen.findByDisplayValue(ACCOUNT_NAME, undefined, untilLoaded);
		return;
	}
	await findDenialFor(document.body, 'serviceaccount');
	await expect(screen.queryByPlaceholderText('Enter name')).toBeNull();
};

export const checkUpdateAccess = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!drawerIsLive(args) || !canReadAccount(args, ACCOUNT)) {
		return;
	}
	await expectGate(nameField, canRenameAccount(args, ACCOUNT));
	await expectGate(
		() => screen.getByTestId('sa-save-btn'),
		canSaveAccount(args, ACCOUNT),
		UNTOUCHED_FORM,
	);
};

export const checkDeleteAccess = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!drawerIsLive(args)) {
		return;
	}
	await expectGate(
		() => screen.getByTestId('sa-delete-btn'),
		canDeleteAccount(args, ACCOUNT),
	);
};

export const checkKeyListAccess = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!drawerIsLive(args)) {
		return;
	}
	if (!canListKeys(args)) {
		await findDenialFor(document.body, 'factor-api-key');
		await expect(screen.queryByTestId(`keys-tab-row-${KEY}`)).toBeNull();
		return;
	}
	if (args.keys > 0) {
		await screen.findByTestId(`keys-tab-row-${KEY}`, undefined, untilLoaded);
	}
};

export const checkAddKeyAccess = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!drawerIsLive(args)) {
		return;
	}
	await expectGate(
		() => screen.getByTestId('sa-add-key-btn'),
		canAddKey(args, ACCOUNT),
	);
};

export const checkRevokeKeyAccess = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!hasKeys(args)) {
		return;
	}
	await expectGate(
		() =>
			within(screen.getByTestId(`keys-tab-row-${KEY}`)).getByTestId(
				'keys-tab-revoke-btn',
			),
		canRevokeKey(args, ACCOUNT, KEY),
	);
};

export const checkKeyUpdateAccess = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!hasKeys(args)) {
		return;
	}
	const modal = await screen.findByTestId(
		'edit-key-modal',
		undefined,
		untilLoaded,
	);
	const allowed = canUpdateKey(args, KEY);

	await expectGate(
		() => within(modal).getByRole('button', { name: 'Save Changes' }),
		allowed,
		UNTOUCHED_FORM,
	);
	await waitFor(
		() =>
			expect(!!within(modal).queryByPlaceholderText('Enter key name')).toBe(
				allowed,
			),
		untilLoaded,
	);
};

/** New Service Account treats a failed check as granted. */
export const checkFailsOpen = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.authzState !== 'error') {
		return;
	}
	await expectGate(() => within(canvasElement).getByTestId('new-sa-btn'), true);
};
