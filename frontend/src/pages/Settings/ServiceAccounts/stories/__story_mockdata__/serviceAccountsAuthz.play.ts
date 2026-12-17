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
	element.getAttribute('aria-disabled') === 'true';

/**
 * A denied control names what it is missing and is turned off. The message alone
 * is not enough: the page reads the same either way.
 */
const expectGate = (element: HTMLElement, allowed: boolean): Promise<void> =>
	waitFor(async () => {
		if (allowed) {
			await expect(element).not.toHaveAttribute('data-denied-permissions');
			return;
		}
		await expect(element).toHaveAttribute('data-denied-permissions');
		await expect(isOff(element)).toBe(true);
	}, untilLoaded);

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

	await expectGate(
		await canvas.findByTestId('sa-search-zone', undefined, untilLoaded),
		allowed,
	);
	await expectGate(canvas.getByTestId('sa-filter-zone'), allowed);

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
		await within(canvasElement).findByTestId(
			'new-sa-btn',
			undefined,
			untilLoaded,
		),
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
		await screen.findByTestId('create-sa-submit-btn', undefined, untilLoaded),
		allowed,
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
		await screen.findByTestId('sa-save-btn', undefined, untilLoaded),
		canSaveAccount(args, ACCOUNT),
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
	await expectGate(
		await screen.findByPlaceholderText('Enter name', undefined, untilLoaded),
		canRenameAccount(args, ACCOUNT),
	);
	await expectGate(
		screen.getByTestId('sa-save-btn'),
		canSaveAccount(args, ACCOUNT),
	);
};

export const checkDeleteAccess = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!drawerIsLive(args)) {
		return;
	}
	await expectGate(
		await screen.findByTestId('sa-delete-btn', undefined, untilLoaded),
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
		await screen.findByTestId('sa-add-key-btn', undefined, untilLoaded),
		canAddKey(args, ACCOUNT),
	);
};

export const checkRevokeKeyAccess = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!hasKeys(args)) {
		return;
	}
	const row = await screen.findByTestId(
		`keys-tab-row-${KEY}`,
		undefined,
		untilLoaded,
	);

	await expectGate(
		within(row).getByTestId('keys-tab-revoke-btn'),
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
		within(modal).getByRole('button', { name: 'Save Changes' }),
		allowed,
	);
	await waitFor(
		() =>
			expect(!!within(modal).queryByPlaceholderText('Enter key name')).toBe(
				allowed,
			),
		untilLoaded,
	);
};

/** A failed check is treated as granted rather than locking everyone out. */
export const checkFailsOpen = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.authzState !== 'error') {
		return;
	}
	const create = await within(canvasElement).findByTestId(
		'new-sa-btn',
		undefined,
		untilLoaded,
	);

	await expect(create).not.toHaveAttribute('data-denied-permissions');
	await expect(isOff(create)).toBe(false);
};
