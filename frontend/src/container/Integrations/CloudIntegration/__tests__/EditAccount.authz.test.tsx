import { CloudAccount } from 'container/Integrations/types';
import { buildCloudIntegrationUpdatePermission } from 'lib/authz/hooks/useAuthZ/permissions/cloud-integration.permissions';
import { setupAuthzDeny } from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';

import AwsAccountSettingsModal from '../AmazonWebServices/EditAccount/AccountSettingsModal';
import { CloudAccount as AwsCloudAccount } from '../AmazonWebServices/types';
import AzureAccountSettingsModal from '../AzureCloudServices/EditAccount/AccountSettingsModal';
import GcpAccountSettingsDrawer from '../GoogleCloudPlatform/EditAccount/AccountSettingsDrawer';
import { gcpAccount } from '../GoogleCloudPlatform/__tests__/mockData';
import { addProjectIds } from '../GoogleCloudPlatform/__tests__/projectIdsTestUtils';

jest.mock('../../../../api/common/logEvent', () => ({
	__esModule: true,
	default: jest.fn(),
}));

type User = ReturnType<typeof userEvent.setup>;

const status = { integration: { last_heartbeat_ts_ms: 0 } };

const awsAccount: AwsCloudAccount = {
	id: 'acc-aws-1',
	cloud_account_id: 'acc-aws-1',
	providerAccountId: '123456789012',
	config: { regions: ['us-east-1'] },
	status,
};

const azureAccount: CloudAccount = {
	id: 'acc-azure-1',
	cloud_account_id: 'acc-azure-1',
	providerAccountId: 'azure-subscription-1',
	config: { deployment_region: 'eastus', resource_groups: ['rg-1', 'rg-2'] },
	status,
};

const noop = (): void => {};

const DRAWERS: [
	string,
	string,
	string,
	() => JSX.Element,
	(user: User) => Promise<void>,
][] = [
	[
		'AWS',
		awsAccount.id,
		'aws-update-account-btn',
		(): JSX.Element => (
			<AwsAccountSettingsModal
				onClose={noop}
				account={awsAccount}
				setActiveAccount={noop}
			/>
		),
		(user): Promise<void> =>
			user.click(screen.getByTestId('aws-region-us-east-2')),
	],
	[
		'Azure',
		azureAccount.id,
		'azure-update-account-btn',
		(): JSX.Element => (
			<AzureAccountSettingsModal
				onClose={noop}
				account={azureAccount}
				setActiveAccount={noop}
			/>
		),
		(user): Promise<void> =>
			user.click(
				within(
					screen.getByTestId('azure-edit-resource-groups-select'),
				).getAllByLabelText('close')[0],
			),
	],
	[
		'GCP',
		gcpAccount.id,
		'gcp-update-account-btn',
		(): JSX.Element => (
			<GcpAccountSettingsDrawer
				onClose={noop}
				account={gcpAccount}
				setActiveAccount={noop}
			/>
		),
		(user): Promise<void> =>
			addProjectIds(user, 'gcp-edit-project-ids-select', ['new-project']),
	],
];

describe('Edit account drawers — authz', () => {
	afterEach(() => {
		server.resetHandlers();
	});

	it.each(DRAWERS)(
		'locks %s Update Changes on update once there are changes to save',
		async (_, accountId, buttonTestId, renderDrawer, makeChange) => {
			server.use(setupAuthzDeny(buildCloudIntegrationUpdatePermission(accountId)));
			const user = userEvent.setup(NO_DELAY_USER_EVENT);

			render(renderDrawer());
			await makeChange(user);

			await waitFor(() =>
				expect(screen.getByTestId(buttonTestId)).toHaveAttribute(
					'data-denied-permissions',
					buildCloudIntegrationUpdatePermission(accountId),
				),
			);
			expect(screen.getByTestId(buttonTestId)).toHaveAttribute(
				'aria-disabled',
				'true',
			);
		},
	);
});
