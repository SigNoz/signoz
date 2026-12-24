/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor } from 'storybook/test';

import {
	type BillingArgs,
	offersCancelSubscription,
} from '../Billing.stories.mocks';

interface PlayContext {
	args: BillingArgs;
}

/** The page fetches the period before it renders a bar, which outlasts the 1s default. */
const untilLoaded = { timeout: 15_000 };

export const cancelSubscription = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!offersCancelSubscription(args)) {
		return;
	}
	await screen.findByTestId('cancel-subscription-btn', undefined, untilLoaded);

	// The button is cloned disabled while its own permission check is in
	// flight, and the click that lands there is dropped rather than queued.
	await waitFor(() =>
		expect(screen.getByTestId('cancel-subscription-btn')).not.toHaveAttribute(
			'aria-disabled',
			'true',
		),
	);

	await userEvent.click(screen.getByTestId('cancel-subscription-btn'));

	// The dialog's `data-testid` never reaches the input: the design system's
	// `Input` forwards a fixed prop list, and `data-*` is not on it.
	await userEvent.type(
		await screen.findByPlaceholderText(
			/enter the word cancel/i,
			undefined,
			untilLoaded,
		),
		'cancel',
	);

	await waitFor(() =>
		expect(
			screen.getByTestId('cancel-subscription-confirm-btn'),
		).not.toHaveAttribute('aria-disabled', 'true'),
	);
};
