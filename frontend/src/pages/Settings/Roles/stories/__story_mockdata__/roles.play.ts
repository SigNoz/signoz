/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, userEvent, waitFor, within } from 'storybook/test';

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
		await canvas.findByTestId('roles-pagination-next', undefined, {
			timeout: 15_000,
		}),
	);
	await waitFor(() =>
		expect(canvas.getByTestId('roles-pagination-total')).toHaveTextContent(
			/^21 — /,
		),
	);
};
