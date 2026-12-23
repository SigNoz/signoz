import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	fillDifferentPasswords,
	revealCurrentPassword,
	reuseCurrentPassword,
	saveName,
	savePassword,
	showResetPassword,
	showUpdateName,
} from './__story_mockdata__/account.play';
import { accountMocks, type AccountArgs } from './Account.stories.mocks';

import SettingsPage from '../../Settings';

const pageStory = storyMocks(accountMocks, { layout: 'app' });

/**
 * The signed in user's own settings: name, password and timezone.
 *
 * Route: `/settings/my-settings`.
 */
const meta = {
	title: 'Pages/Settings/Account',
	tags: ['play'],
	component: SettingsPage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<AccountArgs>;

export default meta;

type Story = StoryObj<AccountArgs>;

/**
 * The signed-in user's own settings: who they are signed in as, the theme and
 * console preferences that follow them, and the license key of the instance.
 */
export const Default: Story = {};

/**
 * A user reading timestamps in a zone other than their browser's, which the
 * console flags so a misread graph is traceable to the setting.
 */
export const TimezoneOverridden: Story = {
	args: { timezone: 'overridden' },
};

/** The name the rest of the console shows this user under. */
export const UpdateName: Story = {
	play: showUpdateName,
};

/** A new name on its way: the button spins and the field locks until it lands. */
export const UpdateNameSaving: Story = {
	args: { nameUpdate: 'loading' },
	play: saveName,
};

/** Changing the password from inside the console rather than the reset flow. */
export const ResetPassword: Story = {
	play: showResetPassword,
};

/** Both passwords filled in and different, so the reset is ready to send. */
export const ResetPasswordReady: Story = {
	play: fillDifferentPasswords,
};

/** The new password repeats the current one: flagged, and the reset stays off. */
export const PasswordUnchanged: Story = {
	play: reuseCurrentPassword,
};

/** The current password shown in plain text through the field's eye toggle. */
export const PasswordRevealed: Story = {
	play: revealCurrentPassword,
};

/** A new password on its way: the button spins and the fields lock until it lands. */
export const ResetPasswordSaving: Story = {
	args: { passwordUpdate: 'loading' },
	play: savePassword,
};

/**
 * A new name saved: the toast confirming it. Set Name update to `error` or
 * `loading` to see the modal instead.
 */
export const NameUpdatedToast: Story = {
	play: saveName,
};

/**
 * A new password saved: the toast confirming it. Set Password update to `error`
 * or `loading` to see the modal instead.
 */
export const PasswordUpdatedToast: Story = {
	play: savePassword,
};
