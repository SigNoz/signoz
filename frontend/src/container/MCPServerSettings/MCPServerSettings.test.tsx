import { logEventMock } from '__tests__/logEventMock';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import MCPServerSettings from './MCPServerSettings';

const mockCopyToClipboard = jest.fn();
const mockNavigate = jest.fn();
const mockUseGetGlobalConfig = jest.fn();
const mockUseGetHosts = jest.fn();
const mockUseGetTenantLicense = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastWarning = jest.fn();

jest.mock('api/generated/services/global', () => ({
	useGetGlobalConfig: (...args: unknown[]): unknown =>
		mockUseGetGlobalConfig(...args),
}));

jest.mock('api/generated/services/zeus', () => ({
	useGetHosts: (...args: unknown[]): unknown => mockUseGetHosts(...args),
}));

jest.mock('hooks/useGetTenantLicense', () => ({
	useGetTenantLicense: (): unknown => mockUseGetTenantLicense(),
}));

jest.mock('react-use', () => ({
	__esModule: true,
	useCopyToClipboard: (): [unknown, jest.Mock] => [null, mockCopyToClipboard],
}));

jest.mock('@signozhq/ui/toast', () => ({
	...jest.requireActual('@signozhq/ui/toast'),
	toast: {
		success: (...args: unknown[]): unknown => mockToastSuccess(...args),
		warning: (...args: unknown[]): unknown => mockToastWarning(...args),
	},
}));

jest.mock('lib/router/navigation', () => ({
	...jest.requireActual('lib/router/navigation'),
	navigate: (...args: unknown[]): unknown => mockNavigate(...args),
}));

jest.mock('utils/basePath', () => ({
	...jest.requireActual('utils/basePath'),
	getBaseUrl: (): string => 'http://localhost',
}));

const MCP_URL = 'https://mcp.us.signoz.cloud/mcp';
const CUSTOM_HOST_URL = 'https://myteam.signoz.cloud';
const DEFAULT_HOST_URL = 'https://default.signoz.cloud';
const SKELETON_TEST_ID = 'mcp-instance-url-skeleton';

function setupLicense({
	isCloudUser = true,
	isEnterpriseSelfHostedUser = false,
}: {
	isCloudUser?: boolean;
	isEnterpriseSelfHostedUser?: boolean;
} = {}): void {
	mockUseGetTenantLicense.mockReturnValue({
		isCloudUser,
		isEnterpriseSelfHostedUser,
		isCommunityUser: !isCloudUser && !isEnterpriseSelfHostedUser,
		isCommunityEnterpriseUser: false,
	});
}

function setupGlobalConfig({ mcpUrl }: { mcpUrl: string | null }): void {
	mockUseGetGlobalConfig.mockReturnValue({
		data: { data: { mcp_url: mcpUrl, ingestion_url: '' }, status: 'success' },
		isLoading: false,
	});
}

function setupHosts({
	hosts = [],
	isLoading = false,
	isError = false,
}: {
	hosts?: { name?: string; url?: string; is_default?: boolean }[];
	isLoading?: boolean;
	isError?: boolean;
} = {}): void {
	mockUseGetHosts.mockReturnValue({
		data: isLoading || isError ? undefined : { data: { hosts } },
		isLoading,
		isError,
	});
}

describe('MCPServerSettings', () => {
	beforeEach(() => {
		// Default: cloud user, hosts loaded but empty → instanceUrl falls back to getBaseUrl()
		setupLicense();
		setupHosts();
	});

	afterEach(() => {
		jest.clearAllMocks();
	});

	it('shows loading spinner while config is loading', () => {
		mockUseGetGlobalConfig.mockReturnValue({
			data: undefined,
			isLoading: true,
		});

		render(<MCPServerSettings />);

		expect(screen.getByRole('img', { name: 'loading' })).toBeInTheDocument();
		expect(screen.queryByTestId('mcp-settings')).not.toBeInTheDocument();
	});

	it('shows fallback page when mcp_url is not configured', () => {
		setupGlobalConfig({ mcpUrl: null });

		render(<MCPServerSettings />);

		expect(
			screen.getByText('MCP Server is available on SigNoz'),
		).toBeInTheDocument();
		expect(screen.queryByTestId('mcp-settings')).not.toBeInTheDocument();
	});

	it('leads with SigNoz sign-in when the MCP endpoint is configured', () => {
		setupGlobalConfig({ mcpUrl: MCP_URL });

		render(<MCPServerSettings />);

		const settings = screen.getByTestId('mcp-settings');
		expect(settings).toHaveTextContent('SigNoz MCP Server');
		expect(settings).toHaveTextContent('without an API key');
		expect(screen.getByTestId('mcp-client-setup')).toHaveTextContent(
			'Configure your client',
		);
		expect(settings).toHaveTextContent(
			/Sign in with SigNoz \(OAuth\).*Continue with SigNoz.*Use a service account API key instead/,
		);
	});

	it('fires PAGE_VIEWED analytics event on mount', () => {
		setupGlobalConfig({ mcpUrl: MCP_URL });

		render(<MCPServerSettings />, undefined, { role: 'ADMIN' });

		expect(logEventMock).toHaveBeenCalledWith('MCP Settings: Page viewed', {
			role: 'ADMIN',
		});
	});

	it('guides other clients through OAuth without asking for a key', async () => {
		setupGlobalConfig({ mcpUrl: MCP_URL });
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		render(<MCPServerSettings />);
		await user.click(screen.getByRole('tab', { name: 'Other' }));

		expect(screen.getByTestId('mcp-client-snippet-other')).toHaveTextContent(
			MCP_URL,
		);
		const setup = screen.getByTestId('mcp-client-setup');
		expect(setup).toHaveTextContent(/Streamable HTTP.*OAuth/);
		expect(setup).not.toHaveTextContent(/api key/i);
	});

	it('lets viewers sign in with their own permissions', () => {
		setupGlobalConfig({ mcpUrl: MCP_URL });

		render(<MCPServerSettings />, undefined, { role: 'VIEWER' });

		expect(screen.getByTestId('mcp-oauth')).toHaveTextContent(
			/SSO.*redirect URI.*Allow.*your SigNoz permissions/,
		);
		expect(screen.getByTestId('mcp-key-help')).toHaveTextContent(
			'Ask your workspace admin',
		);
		expect(screen.queryByTestId('mcp-create-sa')).not.toBeInTheDocument();
	});

	it('navigates to service accounts when admin clicks Create CTA', async () => {
		setupGlobalConfig({ mcpUrl: MCP_URL });
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		render(<MCPServerSettings />, undefined, { role: 'ADMIN' });

		expect(screen.getByTestId('mcp-service-account')).toHaveTextContent(
			/workspace URL.*key.*Authorize access/,
		);
		await user.click(screen.getByTestId('mcp-create-sa'));

		expect(mockNavigate).toHaveBeenCalledWith(
			'/settings/service-accounts?create-sa=true',
		);
	});

	it('copies instance URL and shows success toast', async () => {
		setupGlobalConfig({ mcpUrl: MCP_URL });
		const user = userEvent.setup();

		render(<MCPServerSettings />);

		await user.click(
			screen.getByRole('button', { name: 'Copy SigNoz workspace URL' }),
		);

		expect(mockCopyToClipboard).toHaveBeenCalledWith('http://localhost');
		expect(mockToastSuccess).toHaveBeenCalledWith(
			'Workspace URL copied to clipboard',
		);
	});

	describe('instance URL resolution', () => {
		it('uses the active custom host URL when available', async () => {
			setupGlobalConfig({ mcpUrl: MCP_URL });
			setupHosts({
				hosts: [
					{ name: 'default', url: DEFAULT_HOST_URL, is_default: true },
					{ name: 'myteam', url: CUSTOM_HOST_URL, is_default: false },
				],
			});
			const user = userEvent.setup();

			render(<MCPServerSettings />);

			expect(screen.getByTestId('mcp-instance-url')).toHaveTextContent(
				CUSTOM_HOST_URL,
			);

			await user.click(
				screen.getByRole('button', { name: 'Copy SigNoz workspace URL' }),
			);

			expect(mockCopyToClipboard).toHaveBeenCalledWith(CUSTOM_HOST_URL);
		});

		it('falls back to the default host URL when no custom host exists', async () => {
			setupGlobalConfig({ mcpUrl: MCP_URL });
			setupHosts({
				hosts: [{ name: 'default', url: DEFAULT_HOST_URL, is_default: true }],
			});
			const user = userEvent.setup();

			render(<MCPServerSettings />);

			expect(screen.getByTestId('mcp-instance-url')).toHaveTextContent(
				DEFAULT_HOST_URL,
			);

			await user.click(
				screen.getByRole('button', { name: 'Copy SigNoz workspace URL' }),
			);

			expect(mockCopyToClipboard).toHaveBeenCalledWith(DEFAULT_HOST_URL);
		});

		it('falls back to browser URL when hosts request errors', async () => {
			setupGlobalConfig({ mcpUrl: MCP_URL });
			setupHosts({ isError: true });
			const user = userEvent.setup();

			render(<MCPServerSettings />);

			await user.click(
				screen.getByRole('button', { name: 'Copy SigNoz workspace URL' }),
			);

			expect(mockCopyToClipboard).toHaveBeenCalledWith('http://localhost');
		});

		it('shows URL skeleton while hosts are loading', () => {
			setupGlobalConfig({ mcpUrl: MCP_URL });
			setupHosts({ isLoading: true });

			render(<MCPServerSettings />);

			expect(screen.queryByTestId('mcp-instance-url')).not.toBeInTheDocument();
			expect(screen.getByTestId(SKELETON_TEST_ID)).toBeInTheDocument();
		});

		it('does not copy while hosts are still loading', async () => {
			setupGlobalConfig({ mcpUrl: MCP_URL });
			setupHosts({ isLoading: true });
			userEvent.setup();

			render(<MCPServerSettings />);

			expect(
				screen.queryByRole('button', { name: 'Copy SigNoz workspace URL' }),
			).not.toBeInTheDocument();
			expect(mockCopyToClipboard).not.toHaveBeenCalled();
		});

		it('disables the hosts query for non-cloud deployments', () => {
			setupGlobalConfig({ mcpUrl: MCP_URL });
			setupLicense({ isCloudUser: false, isEnterpriseSelfHostedUser: true });

			render(<MCPServerSettings />, undefined, { role: 'ADMIN' });

			const callOptions = mockUseGetHosts.mock.calls[0]?.[0];
			expect(callOptions?.query?.enabled).toBe(false);
		});

		it('uses browser URL immediately for enterprise self-hosted (no skeleton)', async () => {
			setupGlobalConfig({ mcpUrl: MCP_URL });
			setupLicense({ isCloudUser: false, isEnterpriseSelfHostedUser: true });
			setupHosts({ isLoading: false });
			const user = userEvent.setup();

			render(<MCPServerSettings />, undefined, { role: 'ADMIN' });

			expect(screen.queryByTestId(SKELETON_TEST_ID)).not.toBeInTheDocument();
			expect(screen.getByTestId('mcp-instance-url')).toHaveTextContent(
				'http://localhost',
			);

			await user.click(
				screen.getByRole('button', { name: 'Copy SigNoz workspace URL' }),
			);

			expect(mockCopyToClipboard).toHaveBeenCalledWith('http://localhost');
		});

		it('enables the hosts query for all cloud users including viewers', () => {
			setupGlobalConfig({ mcpUrl: MCP_URL });
			setupLicense({ isCloudUser: true });

			render(<MCPServerSettings />, undefined, { role: 'VIEWER' });

			const callOptions = mockUseGetHosts.mock.calls[0]?.[0];
			expect(callOptions?.query?.enabled).toBe(true);
		});

		it('shows instance URL for cloud viewer', () => {
			setupGlobalConfig({ mcpUrl: MCP_URL });
			setupLicense({ isCloudUser: true });
			setupHosts({
				hosts: [{ name: 'default', url: DEFAULT_HOST_URL, is_default: true }],
			});

			render(<MCPServerSettings />, undefined, { role: 'VIEWER' });

			expect(screen.queryByTestId(SKELETON_TEST_ID)).not.toBeInTheDocument();
			expect(screen.getByTestId('mcp-instance-url')).toHaveTextContent(
				DEFAULT_HOST_URL,
			);
		});
	});
});
