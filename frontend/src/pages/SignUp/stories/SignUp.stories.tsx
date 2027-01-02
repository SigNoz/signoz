import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import { SIGNUP_EMAIL, SIGNUP_PASSWORD } from './__story_mockdata__/signUp';
import SignUp from '../SignUp';
import { signUpMocks } from './SignUp.stories.mocks';

type SignUpArgs = PageStoryArgs<typeof signUpMocks>;

const pageStory = storyMocks(signUpMocks, { layout: 'app' });

/**
 * The sign up form, including the first run of a self hosted instance.
 *
 * Route: `/signup`.
 */
const meta = {
	title: 'Pages/Auth/Sign Up',
	tags: ['play'],
	component: SignUp,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<SignUpArgs>;

export default meta;

type Story = StoryObj<SignUpArgs>;

const fillForm = async (
	canvasElement: HTMLElement,
	confirmPassword: string,
): Promise<void> => {
	const canvas = within(canvasElement);

	await userEvent.type(
		canvas.getByPlaceholderText(/john@signoz.io/i),
		SIGNUP_EMAIL,
	);
	await userEvent.type(
		canvas.getByPlaceholderText(/enter new password/i),
		SIGNUP_PASSWORD,
	);
	await userEvent.type(
		canvas.getByPlaceholderText(/confirm your new password/i),
		confirmPassword,
	);
	// The mismatch message is what the blur is for, not the typing.
	await userEvent.tab();
};

/** The first account on a fresh install, which is always an admin. */
export const Default: Story = {};

/** The confirmation typed differently, caught when the field is left. */
export const PasswordMismatch: Story = {
	play: async ({ canvasElement }): Promise<void> => {
		await fillForm(canvasElement, 'something-else');
		await within(canvasElement).findByText(/passwords don't match/i);
	},
};

/** A workspace that already has its admin, which is what setup being done looks like. */
export const RegistrationRejected: Story = {
	args: { registration: 'rejected' },
	// The deliberate 409 is the state under test.
	parameters: { allowConsoleErrors: true },
	play: async ({ canvasElement }): Promise<void> => {
		const canvas = within(canvasElement);
		const liveRegion = canvas.getByTestId('signup-error-live-region');

		await expect(liveRegion).toHaveAttribute('aria-live', 'assertive');
		await expect(liveRegion).toHaveAttribute('aria-atomic', 'true');
		await expect(liveRegion).toBeEmptyDOMElement();

		await fillForm(canvasElement, SIGNUP_PASSWORD);
		await userEvent.click(
			canvas.getByRole('button', { name: /access my workspace/i }),
		);
		const error = await canvas.findByTestId('auth-error');
		await expect(liveRegion).toContainElement(error);
		await expect(error).toHaveTextContent(/already_exists/i);
		await expect(error).toHaveTextContent(
			/this workspace already has an admin/i,
		);
	},
};
