import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { render, screen } from 'tests/test-utils';
import { USER_ROLES } from 'types/roles';

import SideNav from '../SideNav';

jest.mock('hooks/useGetTenantLicense');

jest.mock('providers/cmdKProvider', () => ({
	useCmdK: (): { openCmdK: jest.Mock } => ({ openCmdK: jest.fn() }),
}));

jest.mock('hooks/hotkeys/useKeyboardHotkeys', () => ({
	useKeyboardHotkeys: (): Record<string, jest.Mock> => ({
		registerShortcut: jest.fn(),
		deregisterShortcut: jest.fn(),
	}),
}));

type TenantLicense = ReturnType<typeof useGetTenantLicense>;

const NO_LICENSE: TenantLicense = {
	isCloudUser: false,
	isEnterpriseSelfHostedUser: false,
	isCommunityUser: false,
	isCommunityEnterpriseUser: false,
};

const AUDIT_LOGS_NAV_ITEM = 'nav-item-audit-logs';

describe('SideNav audit logs entry', () => {
	it.each([
		['cloud', { ...NO_LICENSE, isCloudUser: true }],
		[
			'enterprise self-hosted',
			{ ...NO_LICENSE, isEnterpriseSelfHostedUser: true },
		],
	])('shows the entry to an admin on %s', (_, license) => {
		jest.mocked(useGetTenantLicense).mockReturnValue(license);

		render(<SideNav isPinned />, undefined, { role: USER_ROLES.ADMIN });

		expect(screen.getByTestId(AUDIT_LOGS_NAV_ITEM)).toBeInTheDocument();
	});

	it.each([USER_ROLES.EDITOR, USER_ROLES.VIEWER])(
		'hides the entry from a %s',
		(role) => {
			jest
				.mocked(useGetTenantLicense)
				.mockReturnValue({ ...NO_LICENSE, isCloudUser: true });

			render(<SideNav isPinned />, undefined, { role });

			expect(screen.queryByTestId(AUDIT_LOGS_NAV_ITEM)).not.toBeInTheDocument();
		},
	);

	it('hides the entry from an admin on a community install', () => {
		jest
			.mocked(useGetTenantLicense)
			.mockReturnValue({ ...NO_LICENSE, isCommunityUser: true });

		render(<SideNav isPinned />, undefined, { role: USER_ROLES.ADMIN });

		expect(screen.queryByTestId(AUDIT_LOGS_NAV_ITEM)).not.toBeInTheDocument();
	});
});
