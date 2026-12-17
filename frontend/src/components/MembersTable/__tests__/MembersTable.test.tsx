import { MemberStatus } from 'container/MembersSettings/utils';
import { render, screen, userEvent } from 'tests/test-utils';

import MembersTable, { MemberRow } from '../MembersTable';

const mockActiveMembers: MemberRow[] = [
	{
		id: 'user-1',
		name: 'Alice Smith',
		email: 'alice@signoz.io',
		status: MemberStatus.Active,
		joinedOn: '1700000000000',
	},
	{
		id: 'user-2',
		name: 'Bob Jones',
		email: 'bob@signoz.io',
		status: MemberStatus.Active,
		joinedOn: null,
	},
];

const mockInvitedMember: MemberRow = {
	id: 'inv-abc',
	name: '',
	email: 'charlie@signoz.io',
	status: MemberStatus.Invited,
	joinedOn: null,
};

const defaultProps = {
	loading: false,
	total: 2,
	currentPage: 1,
	pageSize: 20,
	isFiltered: false,
	onClearSearch: jest.fn(),
	onPageChange: jest.fn(),
	onRowClick: jest.fn(),
};

describe('MembersTable', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('renders member rows with name, email, and ACTIVE status', () => {
		render(<MembersTable {...defaultProps} data={mockActiveMembers} />);

		expect(screen.getByText('Alice Smith')).toBeInTheDocument();
		expect(screen.getByText('alice@signoz.io')).toBeInTheDocument();
		expect(screen.getAllByText('ACTIVE')).toHaveLength(2);
	});

	it('renders INVITED badge for pending invite members', () => {
		render(
			<MembersTable
				{...defaultProps}
				data={[...mockActiveMembers, mockInvitedMember]}
				total={3}
			/>,
		);

		expect(screen.getByText('INVITED')).toBeInTheDocument();
		expect(screen.getByText('charlie@signoz.io')).toBeInTheDocument();
	});

	it('calls onRowClick with the member data when a row is clicked', async () => {
		const onRowClick = jest.fn() as jest.MockedFunction<
			(member: MemberRow) => void
		>;
		const user = userEvent.setup();

		render(
			<MembersTable
				{...defaultProps}
				data={mockActiveMembers}
				onRowClick={onRowClick}
			/>,
		);

		await user.click(screen.getByText('Alice Smith'));

		expect(onRowClick).toHaveBeenCalledTimes(1);
		expect(onRowClick).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'user-1', email: 'alice@signoz.io' }),
		);
	});

	it('renders DELETED badge and calls onRowClick when a deleted member row is clicked', async () => {
		const onRowClick = jest.fn();
		const user = userEvent.setup();
		const deletedMember: MemberRow = {
			id: 'user-del',
			name: 'Dave Deleted',
			email: 'dave@signoz.io',
			status: MemberStatus.Deleted,
			joinedOn: null,
		};

		render(
			<MembersTable
				{...defaultProps}
				data={[...mockActiveMembers, deletedMember]}
				total={3}
				onRowClick={onRowClick}
			/>,
		);

		expect(screen.getByText('DELETED')).toBeInTheDocument();
		await user.click(screen.getByText('Dave Deleted'));
		expect(onRowClick).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'user-del' }),
		);
	});

	it('shows "No members found" when the default view is empty', () => {
		render(<MembersTable {...defaultProps} data={[]} total={0} />);

		expect(screen.getByText('No members found')).toBeInTheDocument();
		expect(
			screen.queryByTestId('no-results-empty-state'),
		).not.toBeInTheDocument();
	});

	it('offers Clear Search when a filter matches nothing', async () => {
		const user = userEvent.setup();
		const onClearSearch = jest.fn();
		render(
			<MembersTable
				{...defaultProps}
				data={[]}
				total={0}
				isFiltered
				onClearSearch={onClearSearch}
			/>,
		);

		expect(screen.getByTestId('no-results-title')).toHaveTextContent(
			'No matching members',
		);
		await user.click(screen.getByTestId('no-results-clear-button'));
		expect(onClearSearch).toHaveBeenCalledTimes(1);
	});

	it('keeps the server order when a column header is clicked', async () => {
		const user = userEvent.setup();
		render(
			<MembersTable
				{...defaultProps}
				data={[mockActiveMembers[1], mockActiveMembers[0]]}
			/>,
		);

		await user.click(screen.getByText('Name / Email'));

		expect(
			screen.getAllByText(/@signoz\.io$/).map((cell) => cell.textContent),
		).toStrictEqual(['bob@signoz.io', 'alice@signoz.io']);
	});

	it('hides pagination when total does not exceed pageSize', () => {
		render(
			<MembersTable
				{...defaultProps}
				data={mockActiveMembers}
				total={2}
				pageSize={20}
			/>,
		);

		expect(
			screen.queryByTestId('members-pagination-total'),
		).not.toBeInTheDocument();
	});

	it('shows pagination when total exceeds pageSize', () => {
		render(
			<MembersTable
				{...defaultProps}
				data={mockActiveMembers}
				total={25}
				pageSize={20}
			/>,
		);

		expect(screen.getByTestId('members-pagination-total')).toHaveTextContent(
			'of 25',
		);
	});
});
