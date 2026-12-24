import { expect, screen, waitFor } from 'storybook/test';

/** Waits until a tooltip holding `text` is visible, among all that are mounted. */
export const findVisibleTooltip = (
	text: string,
	waitForOptions?: Parameters<typeof waitFor>[1],
): Promise<void> =>
	waitFor(
		() =>
			expect(
				screen
					.getAllByRole('tooltip')
					.find((tip) => tip.textContent?.includes(text)),
			).toBeVisible(),
		waitForOptions,
	);
