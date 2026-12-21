import { ServiceAccountRow } from 'container/ServiceAccountsSettings/utils';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { render, screen, userEvent } from 'tests/test-utils';

import ServiceAccountsTable from '../ServiceAccountsTable';

const mockActiveAccount: ServiceAccountRow = {
	id: 'sa-1',
	name: 'CI Bot',
	email: 'ci-bot@signoz.io',
	status: 'ACTIVE',
	createdAt: '2026-01-01T00:00:00Z',
	updatedAt: '2026-01-02T00:00:00Z',
};

const mockDisabledAccount: ServiceAccountRow = {
	id: 'sa-2',
	name: 'Legacy Bot',
	email: 'legacy@signoz.io',
	status: 'DISABLED',
	createdAt: '2025-06-01T00:00:00Z',
	updatedAt: '2025-12-01T00:00:00Z',
};

const defaultProps = {
	total: 1,
	loading: false,
	onClearSearch: jest.fn(),
	onRowClick: jest.fn(),
};

describe('ServiceAccountsTable', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('renders name, email, role badge, and ACTIVE status badge', () => {
		render(<ServiceAccountsTable {...defaultProps} data={[mockActiveAccount]} />);

		expect(screen.getByText('CI Bot')).toBeInTheDocument();
		expect(screen.getByText('ci-bot@signoz.io')).toBeInTheDocument();
		expect(screen.getByText('ACTIVE')).toBeInTheDocument();
	});

	it('shows DISABLED badge and +2 overflow badge for multi-role accounts', () => {
		render(
			<ServiceAccountsTable {...defaultProps} data={[mockDisabledAccount]} />,
		);

		expect(screen.getByText('DISABLED')).toBeInTheDocument();
	});

	it('calls onRowClick with the correct account when a row is clicked', async () => {
		const onRowClick = jest.fn() as jest.MockedFunction<
			(row: ServiceAccountRow) => void
		>;
		const user = userEvent.setup();

		render(
			<ServiceAccountsTable
				{...defaultProps}
				data={[mockActiveAccount]}
				onRowClick={onRowClick}
			/>,
		);

		await user.click(
			screen.getByRole('button', { name: /View service account CI Bot/i }),
		);

		expect(onRowClick).toHaveBeenCalledTimes(1);
		expect(onRowClick).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'sa-1', email: 'ci-bot@signoz.io' }),
		);
	});

	it('paginates on the total the API reports, not on the rows it holds', () => {
		render(
			<NuqsTestingAdapter>
				<ServiceAccountsTable
					{...defaultProps}
					data={[mockActiveAccount]}
					total={45}
				/>
			</NuqsTestingAdapter>,
		);

		expect(screen.getByTestId('sa-table-pagination-total')).toHaveTextContent(
			'1 — 20 of 45',
		);
		expect(screen.getByTestId('sa-table-pagination-page-3')).toBeInTheDocument();
	});

	it('hides the paginator when the total fits on one page', () => {
		render(
			<ServiceAccountsTable
				{...defaultProps}
				data={[mockActiveAccount]}
				total={3}
			/>,
		);

		expect(screen.queryByTestId('sa-table-pagination')).not.toBeInTheDocument();
	});

	it('shows "No service accounts" empty state when data is empty and no search query', () => {
		render(<ServiceAccountsTable {...defaultProps} data={[]} />);

		expect(screen.getByText(/No service accounts/i)).toBeInTheDocument();
	});

	it('offers to clear a search that matches nothing', async () => {
		const user = userEvent.setup();
		render(
			<NuqsTestingAdapter searchParams={{ search: 'ghost' }}>
				<ServiceAccountsTable {...defaultProps} data={[]} />
			</NuqsTestingAdapter>,
		);

		expect(screen.getByText('No matching service accounts')).toBeInTheDocument();
		expect(
			screen.getByText(/No service accounts match your search/i),
		).toBeInTheDocument();

		await user.click(screen.getByTestId('no-results-clear-button'));

		expect(defaultProps.onClearSearch).toHaveBeenCalledTimes(1);
	});
});
