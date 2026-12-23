/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import {
	canCreate,
	canDelete,
	canList,
	canRead,
	canUpdate,
	type CloudIntegrationArgs,
	offersAccountActions,
	offersIntegrateNow,
	openEditAccount,
	showsServices,
	untilLoaded,
} from '../CloudIntegration.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: CloudIntegrationArgs;
}

const DENIED = 'permission-denied-callout';

/**
 * A pending check locks the button too, so a denial is read from the
 * permission it names rather than from `aria-disabled`.
 */
const expectGated = (button: HTMLElement, allowed: boolean): Promise<void> =>
	waitFor(async () => {
		if (allowed) {
			await expect(button).not.toHaveAttribute('aria-disabled', 'true');
			return;
		}
		await expect(button.getAttribute('data-denied-permissions') ?? '').toContain(
			'cloud-integration',
		);
		await expect(button).toHaveAttribute('aria-disabled', 'true');
	}, untilLoaded);

export const expectListDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.authzState !== 'loaded' || canList(args)) {
		return;
	}
	const canvas = within(canvasElement);

	await expect(
		await canvas.findByTestId(DENIED, undefined, untilLoaded),
	).toHaveTextContent('list:cloud-integration');
	await expect(canvas.getByTestId('cloud-header-breadcrumb')).toBeVisible();
	await expect(canvas.queryByTestId('cloud-integrate-now-btn')).toBeNull();
	await expect(canvas.queryByTestId('cloud-account-selector')).toBeNull();
};

export const expectReadDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.authzState !== 'loaded' || !offersAccountActions(args)) {
		return;
	}
	const canvas = within(canvasElement);

	await canvas.findByTestId('cloud-account-selector', undefined, untilLoaded);
	if (canRead(args)) {
		return;
	}
	await expect(
		await canvas.findByTestId(DENIED, undefined, untilLoaded),
	).toHaveTextContent('read:cloud-integration');
	await expect(canvas.queryByTestId('cloud-services-enabled')).toBeNull();
};

export const expectCreateDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!offersIntegrateNow(args) && !offersAccountActions(args)) {
		return;
	}
	const button = await within(canvasElement).findByTestId(
		args.accounts > 0 ? 'cloud-add-account-btn' : 'cloud-integrate-now-btn',
		undefined,
		untilLoaded,
	);

	await expectGated(button, canCreate(args));
};

/**
 * The switches stay usable, so a change brings up Save, and Save is what the
 * permission locks. On AWS the settings drawer's Update Changes follows the same
 * rule once a region changes.
 */
export const expectUpdateDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		!offersAccountActions(args) ||
		!showsServices(args) ||
		args.enabledServices === 0
	) {
		return;
	}
	const canvas = within(canvasElement);
	const [firstSwitch] = await canvas.findAllByRole(
		'switch',
		undefined,
		untilLoaded,
	);

	await userEvent.click(firstSwitch);
	await expectGated(
		await canvas.findByTestId('cloud-service-save-btn', undefined, untilLoaded),
		canUpdate(args),
	);

	if (args.provider !== 'aws') {
		return;
	}
	await openEditAccount(canvasElement);
	await userEvent.click(
		await screen.findByRole('checkbox', { name: /us-east-2/i }),
	);
	await expectGated(
		await screen.findByTestId('aws-update-account-btn'),
		canUpdate(args),
	);
};

export const expectDeleteDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!offersAccountActions(args)) {
		return;
	}
	await openEditAccount(canvasElement);
	await expectGated(
		await screen.findByTestId(
			'cloud-disconnect-account-btn',
			undefined,
			untilLoaded,
		),
		canDelete(args),
	);
};

/** A check that fails rather than denies leaves every gate open. */
export const expectChecksFailOpen = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.authzState !== 'error' || !offersAccountActions(args)) {
		return;
	}
	const canvas = within(canvasElement);

	await expectGated(
		await canvas.findByTestId('cloud-add-account-btn', undefined, untilLoaded),
		true,
	);
	await expect(canvas.queryByTestId(DENIED)).toBeNull();
};
