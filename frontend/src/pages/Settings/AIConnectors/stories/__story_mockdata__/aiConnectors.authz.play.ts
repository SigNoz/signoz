/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, waitFor, within } from 'storybook/test';

import {
	type AIConnectorsArgs,
	allows,
	CREATE_CONNECTOR,
	DELETE_CONNECTOR,
	FIRST_CONNECTION_ID,
	LIST_CONNECTOR,
	READ_CONNECTOR,
	showsSections,
	untilLoaded,
	UPDATE_CONNECTOR,
} from '../AIConnectors.stories.mocks';
import { clickWhenReady, isBusy, isDisabled } from './aiConnectors.play';

interface PlayContext {
	canvasElement: HTMLElement;
	args: AIConnectorsArgs;
}

const MANAGE_BUTTON = `connector-manage-button-${FIRST_CONNECTION_ID}`;
const TEST_BUTTON = `connector-test-button-${FIRST_CONNECTION_ID}`;
const REFRESH_BUTTON = `connector-refresh-button-${FIRST_CONNECTION_ID}`;

const expectGated = (
	element: HTMLElement,
	args: AIConnectorsArgs,
	...permissions: string[]
): Promise<void> =>
	waitFor(async () => {
		await expect(isBusy(element)).toBe(false);
		await expect(isDisabled(element)).toBe(!allows(args, ...permissions));
	}, untilLoaded);

const hasRows = (args: AIConnectorsArgs): boolean =>
	showsSections(args) && args.connections > 0;

export const expectListDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.authzState !== 'loaded' || allows(args, LIST_CONNECTOR)) {
		return;
	}

	await within(canvasElement).findByText(
		/is not authorized/,
		undefined,
		untilLoaded,
	);
	await expect(
		within(canvasElement).queryByTestId('ai-connectors-settings'),
	).toBeNull();
};

export const expectCreateDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsSections(args)) {
		return;
	}

	const connect = await within(canvasElement).findByTestId(
		'connect-datadog-button',
		undefined,
		untilLoaded,
	);
	await expectGated(connect, args, CREATE_CONNECTOR);
};

export const expectReadDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!hasRows(args)) {
		return;
	}

	const manage = await within(canvasElement).findByTestId(
		MANAGE_BUTTON,
		undefined,
		untilLoaded,
	);
	await expectGated(manage, args, READ_CONNECTOR);
};

export const expectUpdateDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!hasRows(args)) {
		return;
	}

	const canvas = within(canvasElement);
	const test = await canvas.findByTestId(TEST_BUTTON, undefined, untilLoaded);
	await expectGated(test, args, UPDATE_CONNECTOR);
	await expectGated(canvas.getByTestId(REFRESH_BUTTON), args, UPDATE_CONNECTOR);
	await waitFor(
		() =>
			expect(canvas.getByTestId(MANAGE_BUTTON)).toHaveTextContent(
				allows(args, UPDATE_CONNECTOR) ? 'Configure' : 'View',
			),
		untilLoaded,
	);
};

export const expectDeleteDenied = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!(hasRows(args) && allows(args, READ_CONNECTOR))) {
		return;
	}

	await clickWhenReady(
		await within(canvasElement).findByTestId(
			MANAGE_BUTTON,
			undefined,
			untilLoaded,
		),
	);
	const remove = await screen.findByTestId(
		'drawer-delete-button',
		undefined,
		untilLoaded,
	);
	await expectGated(remove, args, DELETE_CONNECTOR);
};
