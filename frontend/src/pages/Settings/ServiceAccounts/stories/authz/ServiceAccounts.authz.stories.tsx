import type { Meta, StoryObj } from '@storybook/react-vite';
import ROUTES from 'constants/routes';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	checkAddKeyAccess,
	checkCreateAccess,
	checkCreateDialogAccess,
	checkDeleteAccess,
	checkFailsOpen,
	checkKeyListAccess,
	checkKeyUpdateAccess,
	checkListAccess,
	checkReadAccess,
	checkRevokeKeyAccess,
	checkUpdateAccess,
} from '../__story_mockdata__/serviceAccountsAuthz.play';
import {
	serviceAccountsMocks,
	type ServiceAccountsArgs,
} from '../ServiceAccounts.stories.mocks';

import SettingsPage from '../../../Settings';

const pageStory = storyMocks(serviceAccountsMocks, { layout: 'app' });

/**
 * The service accounts page with one permission missing at a time. Every story
 * here is an admin denied exactly what its name says. `serviceaccount` gates the
 * list, the create dialog and the drawer's Overview; `factor-api-key` gates the
 * Keys tab, together with `attach` and `detach` on the account.
 *
 * Route: `/settings/service-accounts`.
 */
const meta = {
	title: 'Pages/Settings/Service Accounts/Authz',
	tags: ['authz', 'play'],
	component: SettingsPage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<ServiceAccountsArgs>;

export default meta;

type Story = StoryObj<ServiceAccountsArgs>;

const at = (params: string): { signoz: { route: string } } => ({
	signoz: { route: `${ROUTES.SERVICE_ACCOUNTS_SETTINGS}?${params}` },
});

const ACCOUNT = 'account=service-account-0';
const KEYS_TAB = `${ACCOUNT}&tab=keys`;

/** The denial takes the place of the table, and the search and status filter go inert. */
export const NoList: Story = {
	args: { revoked: ['list:serviceaccount'] },
	play: checkListAccess,
};

/** The list is intact and New Service Account stays in the header, locked. */
export const NoCreate: Story = {
	args: { revoked: ['create:serviceaccount'] },
	play: checkCreateAccess,
};

/** The create dialog, reached by its URL, shows the denial in place of the form. */
export const NoCreateDialog: Story = {
	args: { revoked: ['create:serviceaccount'] },
	parameters: at('create-sa=true'),
	play: checkCreateDialogAccess,
};

/** The drawer opens on the denial instead of the account's details, and Save is locked. */
export const NoRead: Story = {
	args: { revoked: ['read:serviceaccount'] },
	parameters: at(ACCOUNT),
	play: checkReadAccess,
};

/** The account opens, but the name is locked and Save is locked with it. */
export const NoUpdate: Story = {
	args: { revoked: ['update:serviceaccount'] },
	parameters: at(ACCOUNT),
	play: checkUpdateAccess,
};

/** Delete Service Account stays in the footer, locked. */
export const NoDelete: Story = {
	args: { revoked: ['delete:serviceaccount'] },
	parameters: at(ACCOUNT),
	play: checkDeleteAccess,
};

/** The Keys tab shows the denial in place of the keys. */
export const NoKeyList: Story = {
	args: { revoked: ['list:factor-api-key'] },
	parameters: at(KEYS_TAB),
	play: checkKeyListAccess,
};

/** Add Key stays beside the tabs, locked. */
export const NoKeyCreate: Story = {
	args: { revoked: ['create:factor-api-key'] },
	parameters: at(KEYS_TAB),
	play: checkAddKeyAccess,
};

/** A key also needs `attach` on the account, so Add Key is locked without it. */
export const NoAttach: Story = {
	args: { revoked: ['attach:serviceaccount'] },
	parameters: at(KEYS_TAB),
	play: checkAddKeyAccess,
};

/** The key's dialog opens with its name and expiry locked, and Save is locked. */
export const NoKeyUpdate: Story = {
	args: { revoked: ['update:factor-api-key'] },
	parameters: at(`${KEYS_TAB}&edit-key=factor-api-key-0`),
	play: checkKeyUpdateAccess,
};

/** Each key's revoke button stays in its row, locked. */
export const NoKeyDelete: Story = {
	args: { revoked: ['delete:factor-api-key'] },
	parameters: at(KEYS_TAB),
	play: checkRevokeKeyAccess,
};

/** Revoking also needs `detach` on the account, so the row button is locked without it. */
export const NoDetach: Story = {
	args: { revoked: ['detach:serviceaccount'] },
	parameters: at(KEYS_TAB),
	play: checkRevokeKeyAccess,
};

/** The create dialog while its permission check is pending: a placeholder in place of the form. */
export const CreateDialogCheckPending: Story = {
	args: { authzState: 'loading' },
	parameters: at('create-sa=true'),
};

/** The drawer's Overview while the read check is pending. */
export const OverviewCheckPending: Story = {
	args: { authzState: 'loading' },
	parameters: at(ACCOUNT),
};

/** The Keys tab while the list check is pending. */
export const KeysCheckPending: Story = {
	args: { authzState: 'loading' },
	parameters: at(KEYS_TAB),
};

/**
 * The permission check itself failed. New Service Account fails open, but the
 * list reads its own check as denied: the filters lock and the table shows empty.
 */
export const CheckFailed: Story = {
	args: { authzState: 'error' },
	// The mocked check intentionally fails; the console error is the state under test.
	parameters: { allowConsoleErrors: true },
	play: checkFailsOpen,
};
