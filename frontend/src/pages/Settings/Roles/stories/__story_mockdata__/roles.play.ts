/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { userEvent, within } from 'storybook/test';

import { pagesRoles, type RolesArgs } from '../Roles.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: RolesArgs;
}

export const goToSecondPage = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!pagesRoles(args)) {
		return;
	}

	const canvas = within(canvasElement);

	await userEvent.click(
		await canvas.findByTitle('Next Page', undefined, { timeout: 15_000 }),
	);
	await canvas.findByText(/^21 — /);
};
