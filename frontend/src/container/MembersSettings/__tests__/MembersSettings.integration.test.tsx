import type { TypesUserDTO } from 'api/generated/services/sigNoz.schemas';
import { UserListPermission } from 'lib/authz/hooks/useAuthZ/permissions/user.permissions';
import {
	AUTHZ_CHECK_URL,
	setupAuthzAdmin,
	setupAuthzDeny,
} from 'lib/authz/utils/authz-test-utils';
import { rest, server } from 'mocks-server/server';
import {
	fireEvent,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';

import { MEMBERS_DEFAULT_QUERY } from '../list.config';
import MembersSettings from '../MembersSettings';

jest.mock('@signozhq/ui/toast', () => ({
	...jest.requireActual('@signozhq/ui/toast'),
	toast: {
		success: jest.fn(),
		danger: jest.fn(),
	},
}));

const USERS_ENDPOINT = '*/api/v3/users';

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

type RequestSpy = jest.MockedFunction<(params: Record<string, string>) => void>;

// Answers every page with the given users; the spy records each request's params.
function answerUsers(
	users: TypesUserDTO[] = mockUsers,
	total = users.length,
): RequestSpy {
	const onRequest = jest.fn() as RequestSpy;
	server.use(
		rest.get(USERS_ENDPOINT, (req, res, ctx) => {
			onRequest(Object.fromEntries(req.url.searchParams));
			return res(
				ctx.status(200),
				ctx.json({
					status: 'success',
					data: {
						users,
						total,
						reservedKeywords: ['created_at', 'email', 'name', 'status', 'updated_at'],
					},
				}),
			);
		}),
	);
	return onRequest;
}

const routeWithSearch = (search: string): string =>
	`/settings/members?${new URLSearchParams({ search }).toString()}`;

describe('MembersSettings (integration)', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		server.use(setupAuthzAdmin());
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('opens on the first page of current and invited members', async () => {
		const onRequest = answerUsers();

		render(<MembersSettings />);

		await screen.findByText('Alice Smith');
		expect(screen.getByText('charlie@signoz.io')).toBeInTheDocument();
		expect(screen.getByText('INVITED')).toBeInTheDocument();
		expect(onRequest).toHaveBeenLastCalledWith({
			limit: '20',
			offset: '0',
			sort: 'created_at',
			order: 'desc',
			query: MEMBERS_DEFAULT_QUERY,
		});
	});

	it('runs the status picks when the Status filter closes', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onRequest = answerUsers();
		render(<MembersSettings />);
		await screen.findByText('Alice Smith');
		const status = within(screen.getByTestId('members-filter-status')).getByRole(
			'combobox',
		);

		await user.click(status);
		await user.click(
			await screen.findByTestId('members-filter-status-option-deleted'),
		);
		// rc-select reads `keyCode`, which user-event's Escape doesn't set.
		fireEvent.keyDown(status, { key: 'Escape', keyCode: 27 });

		await waitFor(() =>
			expect(onRequest).toHaveBeenLastCalledWith({
				limit: '20',
				offset: '0',
				sort: 'created_at',
				order: 'desc',
				query: "status IN ['active', 'pending_invite', 'deleted']",
			}),
		);
	});

	it('pages on the server', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onRequest = answerUsers(mockUsers, 45);
		render(<MembersSettings />);

		await screen.findByText('Alice Smith');
		expect(
			screen.getByTestId('members-table-pagination-total'),
		).toHaveTextContent('1 — 20 of 45');

		await user.click(screen.getByTestId('members-table-pagination-page-2'));

		await waitFor(() =>
			expect(onRequest).toHaveBeenLastCalledWith({
				limit: '20',
				offset: '20',
				sort: 'created_at',
				order: 'desc',
				query: MEMBERS_DEFAULT_QUERY,
			}),
		);
	});

	it('sends the sort and order from the URL', async () => {
		const onRequest = answerUsers();

		render(<MembersSettings />, undefined, {
			initialRoute: `/settings/members?orderBy=${encodeURIComponent(
				JSON.stringify({ columnName: 'name', order: 'asc' }),
			)}`,
		});

		await screen.findByText('Alice Smith');
		expect(onRequest).toHaveBeenLastCalledWith({
			limit: '20',
			offset: '0',
			sort: 'email',
			order: 'asc',
			query: MEMBERS_DEFAULT_QUERY,
		});
	});

	it('sorts on the server from the first page when a header is clicked', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onRequest = answerUsers(mockUsers, 45);
		render(<MembersSettings />, undefined, {
			initialRoute: '/settings/members?page=2',
		});
		await screen.findByText('Alice Smith');

		await user.click(screen.getByText('Name / Email'));

		await waitFor(() =>
			expect(onRequest).toHaveBeenLastCalledWith({
				limit: '20',
				offset: '0',
				sort: 'email',
				order: 'asc',
				query: MEMBERS_DEFAULT_QUERY,
			}),
		);
	});

	it('shows a rejected filter in place of the table', async () => {
		server.use(
			rest.get(USERS_ENDPOINT, (_req, res, ctx) =>
				res(
					ctx.status(400),
					ctx.json({
						status: 'error',
						error: {
							code: 'user_list_filter_invalid',
							message: 'invalid filter query: unknown key foo',
						},
					}),
				),
			),
		);

		render(<MembersSettings />, undefined, {
			initialRoute: routeWithSearch("foo = 'x'"),
		});

		await expect(
			screen.findByTestId('members-invalid-query-detail'),
		).resolves.toHaveTextContent('unknown key foo');
	});

	it('goes back to the default filter from the no-matches state', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onRequest = answerUsers([]);
		render(<MembersSettings />, undefined, {
			initialRoute: routeWithSearch("name CONTAINS 'zzz'"),
		});

		await user.click(await screen.findByTestId('no-results-clear-button'));

		await waitFor(() =>
			expect(onRequest).toHaveBeenLastCalledWith({
				limit: '20',
				offset: '0',
				sort: 'created_at',
				order: 'desc',
				query: MEMBERS_DEFAULT_QUERY,
			}),
		);
	});

	it('does not list members or allow filtering without list:user', async () => {
		server.use(setupAuthzDeny(UserListPermission));
		const onRequest = answerUsers();

		render(<MembersSettings />);

		await expect(
			screen.findByTestId('permission-denied-callout'),
		).resolves.toBeInTheDocument();
		expect(
			within(screen.getByTestId('members-filter-status')).getByRole('combobox'),
		).toBeDisabled();
		expect(onRequest).not.toHaveBeenCalled();
	});

	it('opens EditMemberDrawer when an active member row is clicked', async () => {
		answerUsers();
		render(<MembersSettings />);

		fireEvent.click(await screen.findByText('Alice Smith'));

		await expect(
			screen.findByText('Member Details'),
		).resolves.toBeInTheDocument();
	});

	it('opens EditMemberDrawer when a deleted member row is clicked', async () => {
		answerUsers();
		render(<MembersSettings />);

		fireEvent.click(await screen.findByText('Dave Deleted'));

		expect(screen.queryByText('Member Details')).toBeInTheDocument();
	});

	it('still lists members when the permission check fails', async () => {
		answerUsers();
		server.use(rest.post(AUTHZ_CHECK_URL, (_, res, ctx) => res(ctx.status(500))));

		render(<MembersSettings />);

		await expect(screen.findByText('Alice Smith')).resolves.toBeInTheDocument();
	});

	it('opens InviteMembersModal when "Invite member" button is clicked', async () => {
		answerUsers();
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
		answerUsers();
		render(<MembersSettings />, undefined, {
			initialRoute: '/settings/members?invite=true',
		});

		await expect(
			screen.findAllByPlaceholderText('e.g. john@signoz.io'),
		).resolves.toHaveLength(3);
	});
});
