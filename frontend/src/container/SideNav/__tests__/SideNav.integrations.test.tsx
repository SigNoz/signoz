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

const INTEGRATIONS_NAV_ITEM = 'nav-item-integrations';

describe('SideNav integrations entry', () => {
	it.each([
		['cloud', USER_ROLES.VIEWER, { ...NO_LICENSE, isCloudUser: true }],
		['cloud', USER_ROLES.ANONYMOUS, { ...NO_LICENSE, isCloudUser: true }],
		[
			'enterprise self-hosted',
			USER_ROLES.VIEWER,
			{ ...NO_LICENSE, isEnterpriseSelfHostedUser: true },
		],
		[
			'enterprise self-hosted',
			USER_ROLES.ANONYMOUS,
			{ ...NO_LICENSE, isEnterpriseSelfHostedUser: true },
		],
	])('shows the entry on %s to a %s', (_, role, license) => {
		jest.mocked(useGetTenantLicense).mockReturnValue(license);

		render(<SideNav isPinned />, undefined, { role });

		expect(screen.getByTestId(INTEGRATIONS_NAV_ITEM)).toBeInTheDocument();
	});

	it('hides the entry from an admin on a community install', () => {
		jest
			.mocked(useGetTenantLicense)
			.mockReturnValue({ ...NO_LICENSE, isCommunityUser: true });

		render(<SideNav isPinned />, undefined, { role: USER_ROLES.ADMIN });

		expect(screen.queryByTestId(INTEGRATIONS_NAV_ITEM)).not.toBeInTheDocument();
	});
});
