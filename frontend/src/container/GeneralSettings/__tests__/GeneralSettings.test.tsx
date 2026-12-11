import { useQueries } from 'react-query';
import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { render, screen, within } from 'tests/test-utils';

import GeneralSettings from '../GeneralSettings';

jest.mock('react-query', () => ({
	...jest.requireActual('react-query'),
	useQueries: jest.fn(),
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
		(useQueries as jest.Mock).mockReturnValue([
			{ ...baseQueryResult },
			{ ...baseQueryResult },
			{ ...baseQueryResult },
			{ ...baseQueryResult },
		]);
	});

	it('renders the custom domain card and email us card for a cloud admin', () => {
		mockTenantLicense(true);

		renderGeneralSettings();

		expect(screen.getByTestId('custom-domain-settings')).toBeInTheDocument();
		expect(screen.getByTestId('email-us-card')).toBeInTheDocument();
	});

	it('renders neither the custom domain card nor email us card for a non-cloud user', () => {
		mockTenantLicense(false);

		renderGeneralSettings();

		expect(
			screen.queryByTestId('custom-domain-settings'),
		).not.toBeInTheDocument();
		expect(screen.queryByTestId('email-us-card')).not.toBeInTheDocument();
	});

	it('keeps the rest of the page when the retention queries fail', () => {
		mockTenantLicense(true);
		(useQueries as jest.Mock).mockReturnValue([
			{ ...baseQueryResult, isLoading: false },
			{ ...baseQueryResult, isLoading: false },
			{
				...baseQueryResult,
				isLoading: false,
				isError: true,
				error: new Error('forbidden'),
			},
			{ ...baseQueryResult, isLoading: false },
		]);

		renderGeneralSettings();

		expect(
			within(screen.getByTestId('retention-controls-card')).getByTestId(
				'retention-controls-error',
			),
		).toHaveTextContent('something_went_wrong');
		expect(screen.getByTestId('custom-domain-settings')).toBeInTheDocument();
		expect(screen.getByTestId('email-us-card')).toBeInTheDocument();
	});
});
