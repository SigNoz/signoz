/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import type { oauthConsentMocks } from '../OAuthConsent.stories.mocks';
import { showsPrompt } from './promptState';

interface PlayContext {
	canvasElement: HTMLElement;
	args: PageStoryArgs<typeof oauthConsentMocks>;
}

const FIND_TIMEOUT = { timeout: 10_000 };

const answer = async (
	{ canvasElement, args }: PlayContext,
	clicked: string,
	other: string,
): Promise<void> => {
	if (!showsPrompt(args)) {
		return;
	}

	const canvas = within(canvasElement);
	await userEvent.click(
		await canvas.findByTestId(clicked, undefined, FIND_TIMEOUT),
	);

	if (args.answer === 'expired') {
		await canvas.findByTestId('oauth-consent-invalid', undefined, FIND_TIMEOUT);
		return;
	}

	if (args.answer === 'failed') {
		await canvas.findByTestId('auth-error', undefined, FIND_TIMEOUT);
		return;
	}

	await waitFor(() =>
		expect(canvas.getByTestId(clicked)).toHaveAttribute('aria-busy', 'true'),
	);
	await expect(canvas.getByTestId(other)).toHaveAttribute(
		'aria-disabled',
		'true',
	);
};

export const allowAccess = (context: PlayContext): Promise<void> =>
	answer(context, 'oauth-consent-approve', 'oauth-consent-deny');

export const denyAccess = (context: PlayContext): Promise<void> =>
	answer(context, 'oauth-consent-deny', 'oauth-consent-approve');
