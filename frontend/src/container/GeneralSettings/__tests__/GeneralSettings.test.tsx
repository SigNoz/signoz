import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { DeploymentHostListPermission } from 'lib/authz/hooks/useAuthZ/permissions/deployment-host.permissions';
import {
	setupAuthzAdmin,
	setupAuthzDeny,
} from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { render, screen, within } from 'tests/test-utils';

import { useRetentionQueries } from '../RetentionControls/useRetentionQueries';
import GeneralSettings from '../GeneralSettings';

jest.mock('../RetentionControls/useRetentionQueries', () => ({
	useRetentionQueries: jest.fn(),
}));

jest.mock('hooks/useGetTenantLicense', () => ({
	useGetTenantLicense: jest.fn(),
}));

jest.mock('container/CustomDomainSettings', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="custom-domain-settings" />,
}));

jest.mock('container/GeneralSettings/EmailUsCard/EmailUsCard', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="email-us-card" />,
}));

const baseQueryResult = {
	isError: false,
	isLoading: true,
	isFetching: true,
	isSuccess: false,
	data: undefined,
	error: null,
	refetch: jest.fn(),
};

const mockRetentionQueries = (
	overrides: Partial<typeof baseQueryResult>[] = [{}, {}, {}, {}],
): void => {
	(useRetentionQueries as jest.Mock).mockReturnValue(
		overrides.map((override) => ({ ...baseQueryResult, ...override })),
	);
};

const mockTenantLicense = (isCloudUser: boolean): void => {
	jest.mocked(useGetTenantLicense).mockReturnValue({
		isCloudUser,
		isEnterpriseSelfHostedUser: !isCloudUser,
		isCommunityUser: false,
		isCommunityEnterpriseUser: false,
	});
};

const renderGeneralSettings = (): void => {
	render(<GeneralSettings />, undefined, {
		appContextOverrides: { activeLicense: null },
	});
};

describe('GeneralSettings', () => {
	beforeEach(() => {
		server.use(setupAuthzAdmin());
		mockRetentionQueries();
	});

	it('renders the custom domain card and email us card for a cloud user with deployment-host list', async () => {
		mockTenantLicense(true);

		renderGeneralSettings();

		await expect(
			screen.findByTestId('custom-domain-settings'),
		).resolves.toBeInTheDocument();
		expect(screen.getByTestId('email-us-card')).toBeInTheDocument();
	});

	it('shows the denial notice instead of the custom domain card without deployment-host list', async () => {
		mockTenantLicense(true);
		server.use(setupAuthzDeny(DeploymentHostListPermission));

		renderGeneralSettings();

		await expect(
			screen.findByTestId('permission-denied-callout'),
		).resolves.toHaveTextContent('deployment-host');
		expect(
			screen.queryByTestId('custom-domain-settings'),
		).not.toBeInTheDocument();
	});

	it('renders neither the custom domain card nor email us card for a non-cloud user', () => {
		mockTenantLicense(false);

		renderGeneralSettings();

		expect(
			screen.queryByTestId('custom-domain-settings'),
		).not.toBeInTheDocument();
		expect(screen.queryByTestId('email-us-card')).not.toBeInTheDocument();
	});

	it('keeps the rest of the page when the retention queries fail', async () => {
		mockTenantLicense(true);
		mockRetentionQueries([
			{ isLoading: false },
			{ isLoading: false },
			{ isLoading: false, isError: true },
			{ isLoading: false },
		]);

		renderGeneralSettings();

		expect(
			within(screen.getByTestId('retention-controls-card')).getByTestId(
				'retention-controls-error',
			),
		).toHaveTextContent('something_went_wrong');
		await expect(
			screen.findByTestId('custom-domain-settings'),
		).resolves.toBeInTheDocument();
		expect(screen.getByTestId('email-us-card')).toBeInTheDocument();
	});
});
