import { ComponentProps } from 'react';
import { toast } from '@signozhq/ui/toast';
import { CloudAccount } from 'container/Integrations/types';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { rest, server } from 'mocks-server/server';
import { RestRequest } from 'msw';
import { render, screen, userEvent, waitFor, within } from 'tests/test-utils';

import { addTags } from '../../__tests__/tagsTestUtils';
import AccountSettingsModal from '../EditAccount/AccountSettingsModal';

jest.mock('../../../../../api/common/logEvent', () => ({
	__esModule: true,
	default: jest.fn(),
}));

jest.mock('@signozhq/ui/toast', () => ({
	...jest.requireActual('@signozhq/ui/toast'),
	toast: {
		success: jest.fn(),
		danger: jest.fn(),
	},
}));

type AccountSettingsModalProps = ComponentProps<typeof AccountSettingsModal>;

const account: CloudAccount = {
	id: 'acc-azure-1',
	cloud_account_id: 'acc-azure-1',
	providerAccountId: 'azure-subscription-1',
	config: { deployment_region: 'eastus', resource_groups: ['rg-1', 'rg-2'] },
	status: { integration: { last_heartbeat_ts_ms: 0 } },
};

const ACCOUNT_URL =
	'http://localhost/api/v1/cloud_integrations/azure/accounts/acc-azure-1';

describe('Azure AccountSettingsModal', () => {
	let updatePayload: unknown;
	const onClose = jest.fn() as jest.MockedFunction<
		AccountSettingsModalProps['onClose']
	>;
	const setActiveAccount = jest.fn() as jest.MockedFunction<
		AccountSettingsModalProps['setActiveAccount']
	>;

	const renderModal = (): void => {
		render(
			<AccountSettingsModal
				onClose={onClose}
				account={account}
				setActiveAccount={setActiveAccount}
			/>,
		);
	};

	beforeEach(() => {
		updatePayload = null;
		server.use(
			setupAuthzAdmin(),
			rest.put(ACCOUNT_URL, async (req: RestRequest, res, ctx) => {
				updatePayload = await req.json();
				return res(ctx.status(204));
			}),
		);
	});

	it('sends every resource group, splitting pasted lists on commas', async () => {
		const user = userEvent.setup();
		renderModal();

		expect(screen.getByTestId('azure-update-account-btn')).toHaveAttribute(
			'aria-disabled',
			'true',
		);

		await addTags(user, 'azure-edit-resource-groups-select', ['rg-3, rg-4,rg-1']);
		await waitFor(() =>
			expect(screen.getByTestId('azure-update-account-btn')).not.toHaveAttribute(
				'aria-disabled',
				'true',
			),
		);
		await user.click(screen.getByTestId('azure-update-account-btn'));

		const resourceGroups = ['rg-1', 'rg-2', 'rg-3', 'rg-4'];
		await waitFor(() =>
			expect(updatePayload).toStrictEqual({
				config: { azure: { resourceGroups } },
			}),
		);
		await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
		expect(setActiveAccount).toHaveBeenCalledWith({
			...account,
			config: { deployment_region: 'eastus', resource_groups: resourceGroups },
		});
		expect(toast.success).toHaveBeenCalledWith(
			'Account settings updated successfully',
			expect.anything(),
		);
	});

	it('blocks the update when every resource group is removed', async () => {
		const user = userEvent.setup();
		renderModal();

		const removeButtons = (): HTMLElement[] =>
			within(
				screen.getByTestId('azure-edit-resource-groups-select'),
			).queryAllByLabelText(/^Remove /);

		await user.click(removeButtons()[0]);
		await user.click(removeButtons()[0]);
		await waitFor(() =>
			expect(screen.getByTestId('azure-update-account-btn')).not.toHaveAttribute(
				'aria-disabled',
				'true',
			),
		);
		await user.click(screen.getByTestId('azure-update-account-btn'));

		await expect(
			screen.findByText('Please add at least one resource group'),
		).resolves.toBeInTheDocument();
		expect(updatePayload).toBeNull();
		expect(onClose).not.toHaveBeenCalled();
	});
});
