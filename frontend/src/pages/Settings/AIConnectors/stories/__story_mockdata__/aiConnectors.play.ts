/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { screen, userEvent, within } from 'storybook/test';

import {
	type AIConnectorsArgs,
	FIRST_CONNECTION_ID,
	isAdmin,
	showsSections,
} from '../AIConnectors.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: AIConnectorsArgs;
}

/** The global config, then both connector lists, answer before a card renders. */
const untilLoaded = { timeout: 15_000 };

export const openConnectDialog = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!(showsSections(args) && isAdmin(args))) {
		return;
	}

	await userEvent.click(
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
	if (!(showsSections(args) && args.connections > 0)) {
		return;
	}

	await userEvent.click(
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
	if (!isAdmin(context.args)) {
		return;
	}

	await openConnectionDrawer(context);
	const toggle = screen.queryByTestId('rotate-credentials-toggle');
	if (!toggle) {
		return;
	}
	await userEvent.click(toggle);
	await screen.findByTestId('rotate-credentials-panel');
};
