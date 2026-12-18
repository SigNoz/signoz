import React from 'react';
import { useIsAIAssistantEnabled } from 'hooks/useIsAIAssistantEnabled';
import SettingsPage from 'pages/Settings/Settings';
import type { IAppContext } from 'providers/App/types';
import { render, screen, within } from 'tests/test-utils';
import { LicensePlatform } from 'types/api/licensesV3/getActive';
import { USER_ROLES } from 'types/roles';

jest.mock('hooks/useIsAIAssistantEnabled', () => ({
	useIsAIAssistantEnabled: jest.fn(),
}));

const mockUseIsAIAssistantEnabled = jest.mocked(useIsAIAssistantEnabled);

jest.mock('components/MarkdownRenderer/MarkdownRenderer', () => ({
	__esModule: true,
	default: ({ children }: { children: React.ReactNode }): React.ReactNode =>
		children,
}));

const getCloudAdminOverrides = (): any => ({
	activeLicense: {
		key: 'test-key',
		platform: LicensePlatform.CLOUD,
	},
});

const getSelfHostedAdminOverrides = (): any => ({
	activeLicense: {
		key: 'test-key',
		platform: LicensePlatform.SELF_HOSTED,
	},
});

describe('SettingsPage nav sections', () => {
	beforeEach(() => {
		mockUseIsAIAssistantEnabled.mockReturnValue(true);
	});

	it('hides "ai-connectors" when Noz is disabled', () => {
		mockUseIsAIAssistantEnabled.mockReturnValue(false);

		render(<SettingsPage />, undefined, {
			role: USER_ROLES.ADMIN,
			appContextOverrides: getCloudAdminOverrides(),
			initialRoute: '/settings',
		});

		expect(screen.getByTestId('mcp-server')).toBeInTheDocument();
		expect(screen.queryByTestId('ai-connectors')).not.toBeInTheDocument();
	});

	describe('Cloud Admin', () => {
		beforeEach(() => {
			render(<SettingsPage />, undefined, {
				role: USER_ROLES.ADMIN,
				appContextOverrides: getCloudAdminOverrides(),
				initialRoute: '/settings',
			});
		});

		it.each([
			'settings-page-sidenav',
			'workspace',
			'account',
			'billing',
			'roles',
			'members',
			'sso',
			'integrations',
			'ingestion',
			'mcp-server',
			'ai-connectors',
		])('renders "%s" element', (id) => {
			expect(screen.getByTestId(id)).toBeInTheDocument();
		});

		it('does not render "notification-channels" element', () => {
			expect(
				screen.queryByTestId('notification-channels'),
			).not.toBeInTheDocument();
		});

		it.each(['Identity & Access', 'Authentication'])(
			'renders "%s" section title',
			(text) => {
				expect(screen.getByText(text)).toBeInTheDocument();
			},
		);
	});

	describe('Cloud Viewer', () => {
		beforeEach(() => {
			render(<SettingsPage />, undefined, {
				role: USER_ROLES.VIEWER,
				appContextOverrides: getCloudAdminOverrides(),
				initialRoute: '/settings',
			});
		});

		it.each(['workspace', 'account', 'roles', 'service-accounts', 'billing'])(
			'renders "%s" element',
			(id) => {
				expect(screen.getByTestId(id)).toBeInTheDocument();
			},
		);

		it('renders "mcp-server" and "ai-connectors" elements', () => {
			expect(screen.getByTestId('mcp-server')).toBeInTheDocument();
			expect(screen.getByTestId('ai-connectors')).toBeInTheDocument();
		});
	});

	describe('Integrations', () => {
		it.each([
			['cloud', USER_ROLES.VIEWER],
			['cloud', USER_ROLES.ANONYMOUS],
			['self-hosted', USER_ROLES.VIEWER],
			['self-hosted', USER_ROLES.ANONYMOUS],
		])('shows "integrations" to a %s %s', (platform, role) => {
			render(<SettingsPage />, undefined, {
				role,
				appContextOverrides:
					platform === 'cloud'
						? getCloudAdminOverrides()
						: getSelfHostedAdminOverrides(),
				initialRoute: '/settings',
			});

			expect(screen.getByTestId('integrations')).toBeInTheDocument();
		});

		it('hides "integrations" without a cloud or self-hosted license', () => {
			render(<SettingsPage />, undefined, {
				role: USER_ROLES.ADMIN,
				appContextOverrides: { activeLicense: null },
				initialRoute: '/settings',
			});

			expect(screen.queryByTestId('integrations')).not.toBeInTheDocument();
		});
	});

	describe('Self-hosted Admin', () => {
		beforeEach(() => {
			render(<SettingsPage />, undefined, {
				role: USER_ROLES.ADMIN,
				appContextOverrides: getSelfHostedAdminOverrides(),
				initialRoute: '/settings',
			});
		});

		it.each([
			'roles',
			'members',
			'integrations',
			'sso',
			'ingestion',
			'mcp-server',
			'ai-connectors',
		])('renders "%s" element', (id) => {
			expect(screen.getByTestId(id)).toBeInTheDocument();
		});
	});

	describe('Workspace blocked', () => {
		const blockedOverrides = (): Partial<IAppContext> => ({
			...getCloudAdminOverrides(),
			trialInfo: {
				trialStart: -1,
				trialEnd: -1,
				onTrial: false,
				workSpaceBlock: true,
				trialConvertedToSubscription: false,
				gracePeriodEnd: -1,
			},
		});

		it('shows Members and Billing but not Roles to a viewer', () => {
			render(<SettingsPage />, undefined, {
				role: USER_ROLES.VIEWER,
				appContextOverrides: blockedOverrides(),
				initialRoute: '/settings',
			});

			expect(screen.getByTestId('members')).toBeInTheDocument();
			expect(screen.getByTestId('billing')).toBeInTheDocument();
			expect(screen.queryByTestId('roles')).not.toBeInTheDocument();
		});

		it('keeps Account out of the viewer nav', () => {
			render(<SettingsPage />, undefined, {
				role: USER_ROLES.VIEWER,
				appContextOverrides: blockedOverrides(),
				initialRoute: '/settings',
			});

			expect(screen.queryByTestId('account')).not.toBeInTheDocument();
		});
	});

	describe('section structure', () => {
		it('renders items in correct sections for cloud admin', () => {
			render(<SettingsPage />, undefined, {
				role: USER_ROLES.ADMIN,
				appContextOverrides: getCloudAdminOverrides(),
				initialRoute: '/settings',
			});

			const sidenav = screen.getByTestId('settings-page-sidenav');
			const sections = within(sidenav).getAllByTestId(/^settings-nav-section-/);

			// Should have at least 2 sections (general + identity-access) for cloud admin
			expect(sections.length).toBeGreaterThanOrEqual(2);
		});

		it('hides section entirely when all items in it are disabled', () => {
			// Community user has very limited access — identity section should be hidden
			render(<SettingsPage />, undefined, {
				role: USER_ROLES.VIEWER,
				appContextOverrides: {
					activeLicense: null,
				},
				initialRoute: '/settings',
			});

			expect(screen.queryByText('IDENTITY & ACCESS')).not.toBeInTheDocument();
		});
	});
});
