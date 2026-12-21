/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { isCloudShell, shellLicense } from '@/storybook/globals/appShellMocks';

import {
	canEditDomain,
	canPickRetentionUnit,
	canSaveRetention,
	offersAddCard,
	offersContactSupport,
	showsDomainActions,
	showsDomainCard,
	showsLicenseKey,
	type WorkspaceArgs,
} from '../Workspace.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: WorkspaceArgs;
}

const untilLoaded = { timeout: 10000 };

const findDenialFor = async (
	canvasElement: HTMLElement,
	kind: string,
): Promise<void> => {
	await waitFor(
		() =>
			expect(
				within(canvasElement)
					.getAllByTestId('permission-denied-callout')
					.some((callout) => callout.textContent?.includes(kind)),
			).toBe(true),
		untilLoaded,
	);
};

const submitNewSubdomain = async (
	canvasElement: HTMLElement,
): Promise<void> => {
	const edit = await within(canvasElement).findByTestId(
		'custom-domain-edit-button',
		undefined,
		untilLoaded,
	);
	// The button's own update check is still pending when it first renders.
	await waitFor(
		() => expect(edit).toHaveAttribute('aria-disabled', 'false'),
		untilLoaded,
	);
	await userEvent.click(edit);
	const input = await screen.findByRole('textbox');
	await userEvent.clear(input);
	await userEvent.type(input, 'watchers');
	await userEvent.click(
		await screen.findByRole('button', { name: /apply changes/i }),
	);
};

export const openCustomDomainMenu = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsDomainActions(args)) {
		return;
	}
	await userEvent.click(
		await within(canvasElement).findByTestId(
			'custom-domain-menu-trigger',
			undefined,
			untilLoaded,
		),
	);
	await screen.findByRole('menu');
};

export const updateCustomDomain = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canEditDomain(args)) {
		return;
	}
	await submitNewSubdomain(canvasElement);
	if (args.domainUpdate === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/workspace url is being updated/i)).toBeVisible(),
		);
	}
};

export const copyLicenseKey = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsLicenseKey(args)) {
		return;
	}
	await userEvent.click(
		await within(canvasElement).findByTestId(
			'license-key-row-copy-btn',
			undefined,
			untilLoaded,
		),
	);
	await screen.findByText(/license key copied to clipboard/i);
};

export const openAddCreditCardFromConflict = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canEditDomain(args)) {
		return;
	}

	await submitNewSubdomain(canvasElement);

	if (args.domainUpdate !== 'error' || !offersContactSupport(args)) {
		return;
	}

	await userEvent.click(
		await screen.findByRole('button', { name: /contact support/i }, untilLoaded),
	);

	// Only a plan without premium support is offered the modal over the chat widget.
	if (offersAddCard(args)) {
		await screen.findByRole(
			'dialog',
			{ name: /Add Credit Card for Chat Support/i },
			untilLoaded,
		);
	}
};

export const checkDomainAccess = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!isCloudShell(args) || args.authzState !== 'loaded') {
		return;
	}
	const canvas = within(canvasElement);

	if (!showsDomainCard(args)) {
		await findDenialFor(canvasElement, 'deployment-host');
		await expect(canvas.queryByTestId('custom-domain-edit-button')).toBeNull();
		return;
	}

	if (!showsDomainActions(args)) {
		return;
	}

	const edit = await canvas.findByTestId(
		'custom-domain-edit-button',
		undefined,
		untilLoaded,
	);
	await waitFor(
		() =>
			canEditDomain(args)
				? expect(edit).not.toHaveAttribute('aria-disabled', 'true')
				: expect(edit).toHaveAttribute('aria-disabled', 'true'),
		untilLoaded,
	);
};

export const checkLicenseAccess = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!shellLicense(args) || args.authzState !== 'loaded') {
		return;
	}
	const canvas = within(canvasElement);

	if (showsLicenseKey(args)) {
		await canvas.findByTestId('license-key-row-copy-btn', undefined, untilLoaded);
		return;
	}

	await findDenialFor(canvasElement, 'license');
	await expect(canvas.queryByTestId('license-key-row-copy-btn')).toBeNull();
};

export const confirmRetentionSave = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canSaveRetention(args)) {
		return;
	}
	const canvas = within(canvasElement);
	// Save stays disabled until a value differs from the one the instance holds.
	// The S3 field carries the same test id; the total comes first.
	const [total] = await canvas.findAllByTestId(
		'metrics-total-retention-field',
		undefined,
		untilLoaded,
	);
	await userEvent.clear(total);
	await userEvent.type(total, '999');
	const save = await canvas.findByTestId(
		'metrics-retention-save-button',
		undefined,
		untilLoaded,
	);
	await waitFor(
		() => expect(save).not.toHaveAttribute('aria-disabled', 'true'),
		untilLoaded,
	);
	await userEvent.click(save);
	// Every signal's dialog is mounted up front, so wait for this one to show.
	await waitFor(
		() =>
			expect(screen.getByTestId('metrics-retention-confirm-button')).toBeVisible(),
		untilLoaded,
	);
};

export const openRetentionUnitMenu = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!canPickRetentionUnit(args)) {
		return;
	}
	// The S3 picker carries the same test id; the total comes first.
	const [unit] = await within(canvasElement).findAllByTestId(
		'metrics-total-retention-unit',
		undefined,
		untilLoaded,
	);
	await userEvent.click(within(unit).getByRole('combobox'));
	await waitFor(
		() =>
			expect(
				screen.getAllByTestId(/^metrics-total-retention-unit-option-/)[0],
			).toBeVisible(),
		untilLoaded,
	);
};
