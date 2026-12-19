import type { TypesUserDTO } from 'api/generated/services/sigNoz.schemas';
import { rest, server } from 'mocks-server/server';
import {
	AUTHZ_CHECK_URL,
	setupAuthzAdmin,
} from 'lib/authz/utils/authz-test-utils';
import {
	fireEvent,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import MembersSettings from '../MembersSettings';

jest.mock('@signozhq/ui/toast', () => ({
	...jest.requireActual('@signozhq/ui/toast'),
	toast: {
		success: jest.fn(),
		danger: jest.fn(),
	},
}));

const USERS_ENDPOINT = '*/api/v2/users';

const mockUsers: TypesUserDTO[] = [
	{
		id: 'user-1',
		displayName: 'Alice Smith',
		email: 'alice@signoz.io',
		status: 'active',
		createdAt: '2024-01-01T00:00:00.000Z',
		updatedAt: '2024-01-01T00:00:00.000Z',
		orgId: 'org-1',
		isRoot: false,
	},
	{
		id: 'user-2',
		displayName: 'Bob Jones',
		email: 'bob@signoz.io',
		status: 'active',
		createdAt: '2024-01-02T00:00:00.000Z',
		updatedAt: '2024-01-02T00:00:00.000Z',
		orgId: 'org-1',
		isRoot: false,
	},
	{
		id: 'inv-1',
		displayName: '',
		email: 'charlie@signoz.io',
		status: 'pending_invite',
		createdAt: '2024-01-03T00:00:00.000Z',
		updatedAt: '2024-01-03T00:00:00.000Z',
		orgId: 'org-1',
		isRoot: false,
	},
	{
		id: 'user-3',
		displayName: 'Dave Deleted',
		email: 'dave@signoz.io',
		status: 'deleted',
		createdAt: '2024-01-04T00:00:00.000Z',
		updatedAt: '2024-01-04T00:00:00.000Z',
		orgId: 'org-1',
		isRoot: false,
	},
];

describe('MembersSettings (integration)', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		server.use(
			rest.get(USERS_ENDPOINT, (_, res, ctx) =>
				res(ctx.status(200), ctx.json({ data: mockUsers })),
			),
			setupAuthzAdmin(),
		);
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('loads and displays active users, pending invites, and deleted members', async () => {
		render(<MembersSettings />);

		await screen.findByText('Alice Smith');
		expect(screen.getByText('Bob Jones')).toBeInTheDocument();
		expect(screen.getByText('charlie@signoz.io')).toBeInTheDocument();
		expect(screen.getByText('Dave Deleted')).toBeInTheDocument();
		expect(screen.getAllByText('ACTIVE')).toHaveLength(2);
		expect(screen.getByText('INVITED')).toBeInTheDocument();
		expect(screen.getByText('DELETED')).toBeInTheDocument();
	});

	it('filters to pending invites via the filter dropdown', async () => {
		const user = userEvent.setup();
		render(<MembersSettings />);

		await screen.findByText('Alice Smith');

		await user.click(screen.getByRole('button', { name: /all members/i }));

		const pendingOption = await screen.findByText(/pending invites/i);
		await user.click(pendingOption);

		await screen.findByText('charlie@signoz.io');
		expect(screen.queryByText('Alice Smith')).not.toBeInTheDocument();
	});

	it('filters members by name using the search input', async () => {
		render(<MembersSettings />);

		await screen.findByText('Alice Smith');

		fireEvent.change(screen.getByPlaceholderText(/Search by name or email/i), {
			target: { value: 'bob' },
		});

		await screen.findByText('Bob Jones');
		expect(screen.queryByText('Alice Smith')).not.toBeInTheDocument();
		expect(screen.queryByText('charlie@signoz.io')).not.toBeInTheDocument();
	});

	it('opens EditMemberDrawer when an active member row is clicked', async () => {
		render(<MembersSettings />);

		fireEvent.click(await screen.findByText('Alice Smith'));

		await expect(
			screen.findByText('Member Details'),
		).resolves.toBeInTheDocument();
	});

	it('opens EditMemberDrawer when a deleted member row is clicked', async () => {
		render(<MembersSettings />);

		fireEvent.click(await screen.findByText('Dave Deleted'));

		expect(screen.queryByText('Member Details')).toBeInTheDocument();
	});

	it('still lists members when the permission check fails', async () => {
		server.use(rest.post(AUTHZ_CHECK_URL, (_, res, ctx) => res(ctx.status(500))));

		render(<MembersSettings />);

		await expect(screen.findByText('Alice Smith')).resolves.toBeInTheDocument();
	});

	it('opens InviteMembersModal when "Invite member" button is clicked', async () => {
		render(<MembersSettings />);

		const inviteBtn = await screen.findByTestId('invite-member-btn');
		await waitFor(() =>
			expect(inviteBtn).not.toHaveAttribute('aria-disabled', 'true'),
		);
		await userEvent.click(inviteBtn);

		await expect(
			screen.findAllByPlaceholderText('e.g. john@signoz.io'),
		).resolves.toHaveLength(3);
	});

	it('opens InviteMembersModal when invite=true query param is present', async () => {
		render(<MembersSettings />, undefined, {
			initialRoute: '/settings/members?invite=true',
		});

		await expect(
			screen.findAllByPlaceholderText('e.g. john@signoz.io'),
		).resolves.toHaveLength(3);
	});
});
