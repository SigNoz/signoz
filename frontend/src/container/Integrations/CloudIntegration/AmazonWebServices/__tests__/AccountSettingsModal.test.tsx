import { ComponentProps } from 'react';
import { toast } from '@signozhq/ui/toast';
import { CloudAccount } from '../types';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { rest, server } from 'mocks-server/server';
import { RestRequest } from 'msw';
import { render, screen, userEvent, waitFor } from 'tests/test-utils';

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
	id: 'acc-aws-1',
	cloud_account_id: 'acc-aws-1',
	providerAccountId: '123456789012',
	config: { regions: ['us-east-1'] },
	status: { integration: { last_heartbeat_ts_ms: 0 } },
};

const ACCOUNT_URL =
	'http://localhost/api/v1/cloud_integrations/aws/accounts/acc-aws-1';

describe('AWS AccountSettingsModal', () => {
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

	it('sends the selected regions', async () => {
		const user = userEvent.setup();
		renderModal();

		expect(screen.getByTestId('aws-update-account-btn')).toHaveAttribute(
			'aria-disabled',
			'true',
		);

		await user.click(screen.getByTestId('aws-region-us-east-2'));
		await waitFor(() =>
			expect(screen.getByTestId('aws-update-account-btn')).not.toHaveAttribute(
				'aria-disabled',
				'true',
			),
		);
		await user.click(screen.getByTestId('aws-update-account-btn'));

		await waitFor(() =>
			expect(updatePayload).toStrictEqual({
				config: { aws: { regions: ['us-east-1', 'us-east-2'] } },
			}),
		);
		await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
		expect(setActiveAccount).toHaveBeenCalledWith({
			...account,
			config: { regions: ['us-east-1', 'us-east-2'] },
		});
		expect(toast.success).toHaveBeenCalledWith(
			'Account settings updated successfully',
			expect.anything(),
		);
	});
});
