/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import {
	type AIConnectorsArgs,
	allows,
	CREATE_CONNECTOR,
	FIRST_CONNECTION_ID,
	READ_CONNECTOR,
	showsSections,
	untilLoaded,
	UPDATE_CONNECTOR,
} from '../AIConnectors.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: AIConnectorsArgs;
}

export const isBusy = (element: HTMLElement): boolean =>
	element.getAttribute('aria-busy') === 'true';

export const isDisabled = (element: HTMLElement): boolean =>
	element.hasAttribute('disabled') ||
	element.getAttribute('aria-disabled') === 'true';

/** A gated button swallows clicks until its permission check answers. */
export const clickWhenReady = async (element: HTMLElement): Promise<void> => {
	await waitFor(
		() => expect(isBusy(element) || isDisabled(element)).toBe(false),
		untilLoaded,
	);
	await userEvent.click(element);
};

export const openConnectDialog = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!(showsSections(args) && allows(args, CREATE_CONNECTOR))) {
		return;
	}

	await clickWhenReady(
		await within(canvasElement).findByTestId(
			'connect-datadog-button',
			undefined,
			untilLoaded,
		),
	);
	await screen.findByTestId('connect-connector-dialog');
};

export const openConnectionDrawer = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		!(showsSections(args) && args.connections > 0 && allows(args, READ_CONNECTOR))
	) {
		return;
	}

	await clickWhenReady(
		await within(canvasElement).findByTestId(
			`connector-manage-button-${FIRST_CONNECTION_ID}`,
			undefined,
			untilLoaded,
		),
	);
	await screen.findByTestId('connector-tools-section', undefined, untilLoaded);
};

export const openCredentialRotation = async (
	context: PlayContext,
): Promise<void> => {
	if (
		!(
			showsSections(context.args) &&
			context.args.connections > 0 &&
			allows(context.args, READ_CONNECTOR, UPDATE_CONNECTOR)
		)
	) {
		return;
	}

	await openConnectionDrawer(context);
	const toggle = await screen.findByTestId(
		'rotate-credentials-toggle',
		undefined,
		untilLoaded,
	);
	await userEvent.click(toggle);
	await screen.findByTestId('rotate-credentials-panel');
};
