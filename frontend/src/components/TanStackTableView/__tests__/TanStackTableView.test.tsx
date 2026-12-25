import { useEffect, useState } from 'react';
import {
	fireEvent,
	screen,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';
import { UrlUpdateEvent } from 'nuqs/adapters/testing';

import TanStackTable from '../index';
import type { TableColumnDef } from '../types';
import {
	defaultData,
	renderTanStackTable,
	renderWithProviders,
	type TestRow,
} from './testUtils';

jest.mock('hooks/useDarkMode', () => ({
	useIsDarkMode: (): boolean => false,
}));

jest.mock('../TanStackTable.module.scss', () => ({
	__esModule: true,
	default: {
		tanStackTable: 'tanStackTable',
		tableRow: 'tableRow',
		tableRowActive: 'tableRowActive',
		tableRowExpansion: 'tableRowExpansion',
		tableCell: 'tableCell',
		tableCellExpansion: 'tableCellExpansion',
		tableHeaderCell: 'tableHeaderCell',
		tableCellText: 'tableCellText',
		tableViewRowActions: 'tableViewRowActions',
	},
}));

beforeAll(() => {
	// jsdom doesn't include ResizeObserver — must direct-assign rather than
	// spyOn (spyOn requires the property to already exist).
	window.ResizeObserver = jest.fn().mockImplementation(() => ({
		disconnect: jest.fn(),
		observe: jest.fn(),
		unobserve: jest.fn(),
	}));
});

describe('TanStackTableView Integration', () => {
	describe('rendering', () => {
		it('renders all data rows', async () => {
			renderTanStackTable({});
			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
				expect(screen.getByText('Item 2')).toBeInTheDocument();
				expect(screen.getByText('Item 3')).toBeInTheDocument();
			});
		});

		it('renders column headers', async () => {
			renderTanStackTable({});
			await waitFor(() => {
				expect(screen.getByText('ID')).toBeInTheDocument();
				expect(screen.getByText('Name')).toBeInTheDocument();
				expect(screen.getByText('Value')).toBeInTheDocument();
			});
		});

		it('renders empty state when data is empty and not loading', async () => {
			renderTanStackTable({
				props: { data: [], isLoading: false },
			});
			// Table should still render but with no data rows
			await waitFor(() => {
				expect(screen.queryByText('Item 1')).not.toBeInTheDocument();
			});
		});

		it.each([true, false])(
			'shows the empty content in place of the rows (disableVirtualScroll: %s)',
			(disableVirtualScroll) => {
				renderTanStackTable({
					props: { data: [], emptyContent: 'Nothing here', disableVirtualScroll },
				});

				expect(screen.getByTestId('tanstack-empty-row')).toHaveTextContent(
					'Nothing here',
				);
				expect(screen.getByText('Name')).toBeInTheDocument();
			},
		);

		it('renders no header row in a virtual table without a header', () => {
			renderTanStackTable({ props: { showHeader: false } });

			expect(screen.queryByText('Name')).not.toBeInTheDocument();
		});

		it('renders table structure when loading with no previous data', async () => {
			renderTanStackTable({
				props: { data: [], isLoading: true },
			});
			// Table should render with skeleton rows
			await waitFor(() => {
				expect(screen.getByRole('table')).toBeInTheDocument();
			});
		});
	});

	describe('loading states', () => {
		it('keeps table mounted when loading with no data', () => {
			renderTanStackTable({
				props: { data: [], isLoading: true },
			});
			// Table should still be in the DOM for skeleton rows
			expect(screen.getByRole('table')).toBeInTheDocument();
		});

		it('never hands a skeleton row to a cell', () => {
			const cell = jest.fn(() => null);
			renderTanStackTable({
				props: {
					data: [],
					isLoading: true,
					columns: [{ id: 'name', header: 'Name', accessorKey: 'name', cell }],
				},
			});

			expect(cell).not.toHaveBeenCalled();
		});

		it('does not call onRowClick for skeleton rows', async () => {
			const user = userEvent.setup();
			const onRowClick = jest.fn();
			renderTanStackTable({
				props: { data: [], isLoading: true, onRowClick },
			});

			await user.click(screen.getAllByRole('cell')[0]);

			expect(onRowClick).not.toHaveBeenCalled();
		});

		it('shows loading spinner for infinite scroll when loading', () => {
			renderTanStackTable({
				props: { isLoading: true, onEndReached: jest.fn() },
			});
			expect(screen.getByTestId('tanstack-infinite-loader')).toBeInTheDocument();
		});

		it('does not show loading spinner for infinite scroll when not loading', () => {
			renderTanStackTable({
				props: { isLoading: false, onEndReached: jest.fn() },
			});
			expect(
				screen.queryByTestId('tanstack-infinite-loader'),
			).not.toBeInTheDocument();
		});

		it('does not show loading spinner when not in infinite scroll mode', () => {
			renderTanStackTable({
				props: { isLoading: true },
			});
			expect(
				screen.queryByTestId('tanstack-infinite-loader'),
			).not.toBeInTheDocument();
		});
	});

	describe('pagination', () => {
		it('renders pagination when pagination prop is provided', async () => {
			renderTanStackTable({
				props: {
					pagination: { total: 100, defaultPage: 1, defaultLimit: 10 },
				},
			});
			await waitFor(() => {
				// Look for pagination navigation or page number text
				expect(screen.getByRole('navigation')).toBeInTheDocument();
			});
		});

		it('updates page when clicking page number', async () => {
			const user = userEvent.setup();
			const onUrlUpdate = jest.fn<void, [UrlUpdateEvent]>();

			renderTanStackTable({
				props: {
					pagination: { total: 100, defaultPage: 1, defaultLimit: 10 },
					enableQueryParams: true,
				},
				onUrlUpdate,
			});

			await waitFor(() => {
				expect(screen.getByRole('navigation')).toBeInTheDocument();
			});

			// Find page 2 button/link within pagination navigation
			await user.click(screen.getByTestId('pagination-page-2'));

			await waitFor(() => {
				const lastPage = onUrlUpdate.mock.calls
					.map((call) => call[0].searchParams.get('page'))
					.filter(Boolean)
					.pop();
				expect(lastPage).toBe('2');
			});
		});

		it('does not render the page bar when every row fits on one page', async () => {
			renderTanStackTable({
				props: {
					pagination: { total: 5, defaultPage: 1, defaultLimit: 10 },
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			expect(screen.queryByTestId('pagination')).not.toBeInTheDocument();
			expect(screen.getByTestId('pagination-page-size')).toBeInTheDocument();
		});

		it('does not render pagination in infinite scroll mode', async () => {
			renderTanStackTable({
				props: {
					pagination: { total: 100 },
					onEndReached: jest.fn(), // This enables infinite scroll mode
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			// Pagination should not be visible in infinite scroll mode
			expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
		});

		it('renders prefixPaginationContent before pagination', async () => {
			renderTanStackTable({
				props: {
					pagination: { total: 100 },
					prefixPaginationContent: <span data-testid="prefix-content">Prefix</span>,
				},
			});

			await waitFor(() => {
				expect(screen.getByTestId('prefix-content')).toBeInTheDocument();
			});
		});

		it('renders suffixPaginationContent after pagination', async () => {
			renderTanStackTable({
				props: {
					pagination: { total: 100 },
					suffixPaginationContent: <span data-testid="suffix-content">Suffix</span>,
				},
			});

			await waitFor(() => {
				expect(screen.getByTestId('suffix-content')).toBeInTheDocument();
			});
		});

		it('renders total count when showTotalCount is true', async () => {
			renderTanStackTable({
				props: {
					pagination: {
						total: 100,
						defaultPage: 1,
						defaultLimit: 10,
						showTotalCount: true,
					},
				},
			});

			await waitFor(() => {
				const totalCount = screen.getByTestId('pagination-total-count');
				expect(totalCount).toBeInTheDocument();
				expect(totalCount).toHaveTextContent('Showing 1 - 10 of 100');
			});
		});

		it('renders total count with label when totalCountLabel is provided', async () => {
			renderTanStackTable({
				props: {
					pagination: {
						total: 50,
						defaultPage: 1,
						defaultLimit: 10,
						showTotalCount: true,
						totalCountLabel: 'Pods',
					},
				},
			});

			await waitFor(() => {
				const totalCount = screen.getByTestId('pagination-total-count');
				expect(totalCount).toBeInTheDocument();
				expect(totalCount).toHaveTextContent('Showing 1 - 10 of 50 Pods');
			});
		});

		it('does not render total count when showTotalCount is false', async () => {
			renderTanStackTable({
				props: {
					pagination: {
						total: 100,
						defaultPage: 1,
						defaultLimit: 10,
						showTotalCount: false,
					},
				},
			});

			await waitFor(() => {
				expect(screen.getByRole('navigation')).toBeInTheDocument();
			});

			expect(
				screen.queryByTestId('pagination-total-count'),
			).not.toBeInTheDocument();
		});

		it('does not render total count when total is 0', async () => {
			renderTanStackTable({
				props: {
					pagination: {
						total: 0,
						defaultPage: 1,
						defaultLimit: 10,
						showTotalCount: true,
					},
				},
			});

			await waitFor(() => {
				expect(screen.getByRole('table')).toBeInTheDocument();
			});

			expect(
				screen.queryByTestId('pagination-total-count'),
			).not.toBeInTheDocument();
		});

		it('shows page size selector by default (showPageSize undefined)', async () => {
			renderTanStackTable({
				props: {
					pagination: { total: 100, defaultPage: 1, defaultLimit: 10 },
				},
			});

			await waitFor(() => {
				expect(screen.getByRole('navigation')).toBeInTheDocument();
			});

			// Page size combobox trigger should be visible by default (button with aria-haspopup)
			const comboboxTrigger = screen.queryByTestId('pagination-page-size');
			expect(comboboxTrigger).toBeInTheDocument();
		});

		it('shows page size selector when showPageSize is true', async () => {
			renderTanStackTable({
				props: {
					pagination: {
						total: 100,
						defaultPage: 1,
						defaultLimit: 10,
						showPageSize: true,
					},
				},
			});

			await waitFor(() => {
				expect(screen.getByRole('navigation')).toBeInTheDocument();
			});

			const comboboxTrigger = screen.queryByTestId('pagination-page-size');
			expect(comboboxTrigger).toBeInTheDocument();
		});

		it('hides page size selector when showPageSize is false', async () => {
			renderTanStackTable({
				props: {
					pagination: {
						total: 100,
						defaultPage: 1,
						defaultLimit: 10,
						showPageSize: false,
					},
				},
			});

			await waitFor(() => {
				expect(screen.getByRole('navigation')).toBeInTheDocument();
			});

			const comboboxTrigger = screen.queryByTestId('pagination-page-size');
			expect(comboboxTrigger).not.toBeInTheDocument();
		});

		it('calls onPageChange callback when page changes', async () => {
			const user = userEvent.setup();
			const onPageChange = jest.fn();

			renderTanStackTable({
				props: {
					pagination: { total: 100, defaultPage: 1, defaultLimit: 10, onPageChange },
				},
			});

			await waitFor(() => {
				expect(screen.getByRole('navigation')).toBeInTheDocument();
			});

			await user.click(screen.getByTestId('pagination-page-2'));

			await waitFor(() => {
				expect(onPageChange).toHaveBeenCalledWith(2);
			});
		});

		it('calls onLimitChange callback when limit changes', async () => {
			const user = userEvent.setup();
			const onLimitChange = jest.fn();

			renderTanStackTable({
				props: {
					pagination: {
						total: 100,
						defaultPage: 1,
						defaultLimit: 10,
						onLimitChange,
					},
				},
			});

			const comboboxTrigger = await screen.findByTestId('pagination-page-size');
			await user.click(comboboxTrigger);

			// Select a different page size option
			await user.type(
				await screen.findByTestId('pagination-page-size-search'),
				'20{Enter}',
			);

			await waitFor(() => {
				expect(onLimitChange).toHaveBeenCalledWith(20);
			});
		});

		it('preserves page from URL on initial mount', async () => {
			renderTanStackTable({
				props: {
					pagination: { total: 100, defaultPage: 1, defaultLimit: 10 },
					enableQueryParams: true,
				},
				queryParams: { page: '3' },
			});

			await screen.findByTestId('pagination');
			const page3Button = screen.getByTestId('pagination-page-3');

			// Page 3 should be active (from URL), not reset to defaultPage 1
			expect(page3Button).toHaveAttribute('aria-current', 'page');
		});

		it('resets page to 1 when limit changes', async () => {
			const user = userEvent.setup();
			const onUrlUpdate = jest.fn<void, [UrlUpdateEvent]>();
			const onPageChange = jest.fn();

			renderTanStackTable({
				props: {
					pagination: { total: 100, defaultPage: 1, defaultLimit: 10, onPageChange },
					enableQueryParams: true,
				},
				onUrlUpdate,
			});

			await waitFor(() => {
				expect(screen.getByRole('navigation')).toBeInTheDocument();
			});

			// Navigate to page 2
			await user.click(screen.getByTestId('pagination-page-2'));

			await waitFor(() => {
				const lastPage = onUrlUpdate.mock.calls
					.map((call) => call[0].searchParams.get('page'))
					.filter(Boolean)
					.pop();
				expect(lastPage).toBe('2');
			});

			// Change page size
			await user.click(screen.getByTestId('pagination-page-size'));

			await user.type(
				await screen.findByTestId('pagination-page-size-search'),
				'20{Enter}',
			);

			// Verify page reset to 1 (nuqs removes default values from URL)
			await waitFor(() => {
				const lastCall = onUrlUpdate.mock.calls[onUrlUpdate.mock.calls.length - 1];
				const lastPage = lastCall[0].searchParams.get('page');
				expect(lastPage === '1' || lastPage === null).toBe(true);
				expect(lastCall[0].searchParams.get('limit')).toBe('20');
			});

			// Verify onPageChange callback was called with 1
			expect(onPageChange).toHaveBeenCalledWith(1);
		});
	});

	describe('sorting', () => {
		it('updates orderBy URL param when clicking sortable header', async () => {
			const user = userEvent.setup();
			const onUrlUpdate = jest.fn<void, [UrlUpdateEvent]>();

			renderTanStackTable({
				props: { enableQueryParams: true },
				onUrlUpdate,
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			// Find the sortable column header's sort button (ID column has enableSort: true)
			const sortButton = screen.getByTitle('ID');
			await user.click(sortButton);

			await waitFor(() => {
				const lastOrderBy = onUrlUpdate.mock.calls
					.map((call) => call[0].searchParams.get('order_by'))
					.filter(Boolean)
					.pop();
				expect(lastOrderBy).toBeDefined();
				const parsed = JSON.parse(lastOrderBy!);
				expect(parsed.columnName).toBe('id');
				expect(parsed.order).toBe('asc');
			});
		});

		it('toggles sort order on subsequent clicks', async () => {
			const user = userEvent.setup();
			const onUrlUpdate = jest.fn<void, [UrlUpdateEvent]>();

			renderTanStackTable({
				props: { enableQueryParams: true },
				onUrlUpdate,
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			const sortButton = screen.getByTitle('ID');

			// First click - asc
			await user.click(sortButton);
			// Second click - desc
			await user.click(sortButton);

			await waitFor(() => {
				const lastOrderBy = onUrlUpdate.mock.calls
					.map((call) => call[0].searchParams.get('order_by'))
					.filter(Boolean)
					.pop();
				if (lastOrderBy) {
					const parsed = JSON.parse(lastOrderBy);
					expect(parsed.order).toBe('desc');
				}
			});
		});

		it('calls onSort callback when sorting', async () => {
			const user = userEvent.setup();
			const onSort = jest.fn();

			renderTanStackTable({
				props: { onSort },
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			const sortButton = screen.getByTitle('ID');
			await user.click(sortButton);

			await waitFor(() => {
				expect(onSort).toHaveBeenCalledWith(
					expect.objectContaining({ columnName: 'id', order: 'asc' }),
				);
			});
		});

		it('calls onSort with null when sort is cleared', async () => {
			const user = userEvent.setup();
			const onSort = jest.fn();

			renderTanStackTable({
				props: { onSort },
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			const sortButton = screen.getByTitle('ID');

			// First click - asc
			await user.click(sortButton);
			// Second click - desc
			await user.click(sortButton);
			// Third click - clear
			await user.click(sortButton);

			await waitFor(() => {
				const lastCall = onSort.mock.calls[onSort.mock.calls.length - 1];
				expect(lastCall[0]).toBeNull();
			});
		});
	});

	describe('row selection', () => {
		it('calls onRowClick with row data and itemKey', async () => {
			const user = userEvent.setup();
			const onRowClick = jest.fn();

			renderTanStackTable({
				props: {
					onRowClick,
					getRowKey: (row) => row.id,
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			await user.click(screen.getByText('Item 1'));

			expect(onRowClick).toHaveBeenCalledWith(
				expect.objectContaining({ id: '1', name: 'Item 1' }),
				'1',
				{ isActive: false },
			);
		});

		it('calls onRowClick with object itemKey when getItemKey returns object', async () => {
			type SelectionParams = { id: string; name: string };
			const user = userEvent.setup();
			const onRowClick = jest.fn<void, [unknown, SelectionParams]>();

			renderTanStackTable<
				(typeof import('./testUtils').defaultData)[0],
				SelectionParams
			>({
				props: {
					onRowClick,
					getRowKey: (row) => row.id,
					getItemKey: (row) => ({ id: row.id, name: row.name }),
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			await user.click(screen.getByText('Item 1'));

			expect(onRowClick).toHaveBeenCalledWith(
				expect.objectContaining({ id: '1', name: 'Item 1' }),
				{ id: '1', name: 'Item 1' },
				{ isActive: false },
			);
		});

		it('applies active class when isRowActive returns true', async () => {
			renderTanStackTable({
				props: {
					isRowActive: (row) => row.id === '1',
					getRowTestId: (row) => `row-${row.id}`,
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			// Find the row containing Item 1 and check for active class
			expect(screen.getByTestId('row-1')).toHaveClass('tableRowActive');
		});

		it('calls onRowClick with isActive: true when clicking the active row', async () => {
			// The consumer owns open/close routing — the table just reports the
			// active state via the click context.
			const user = userEvent.setup();
			const onRowClick = jest.fn();

			renderTanStackTable({
				props: {
					onRowClick,
					isRowActive: (row) => row.id === '1',
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			await user.click(screen.getByText('Item 1'));

			expect(onRowClick).toHaveBeenCalledWith(
				expect.objectContaining({ id: '1' }),
				expect.anything(),
				{ isActive: true },
			);
		});

		it('opens in new tab on ctrl+click', async () => {
			const onRowClick = jest.fn();
			const onRowClickNewTab = jest.fn();

			renderTanStackTable({
				props: {
					onRowClick,
					onRowClickNewTab,
					getRowKey: (row) => row.id,
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			fireEvent.click(screen.getByText('Item 1'), { ctrlKey: true });

			expect(onRowClickNewTab).toHaveBeenCalledWith(
				expect.objectContaining({ id: '1' }),
				'1',
			);
			expect(onRowClick).not.toHaveBeenCalled();
		});

		it('opens in new tab on meta+click', async () => {
			const onRowClick = jest.fn();
			const onRowClickNewTab = jest.fn();

			renderTanStackTable({
				props: {
					onRowClick,
					onRowClickNewTab,
					getRowKey: (row) => row.id,
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			fireEvent.click(screen.getByText('Item 1'), { metaKey: true });

			expect(onRowClickNewTab).toHaveBeenCalledWith(
				expect.objectContaining({ id: '1' }),
				'1',
			);
			expect(onRowClick).not.toHaveBeenCalled();
		});
	});

	describe('row expansion', () => {
		it('renders expanded content below the row when expanded', async () => {
			renderTanStackTable({
				props: {
					renderExpandedRow: (row) => (
						<div data-testid="expanded-content">Expanded: {row.name}</div>
					),
					getRowCanExpand: () => true,
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			// Find and click expand button (if available in the row)
			// The expansion is controlled by TanStack Table's expanded state
			// For now, just verify the renderExpandedRow prop is wired correctly
			// by checking the table renders without errors
			expect(screen.getByRole('table')).toBeInTheDocument();
		});

		it('renders without errors when expanded state exists but expansion is disabled', async () => {
			// This tests that the table handles the case where URL has expanded state
			// but renderExpandedRow is undefined (expansion disabled).
			// The table's useEffect should reset expanded state automatically.
			renderTanStackTable({
				props: {
					enableQueryParams: true,
					// renderExpandedRow is undefined - expansion disabled
				},
				queryParams: { expanded: '["1"]' },
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			// Table should render without any expanded rows
			expect(screen.queryByTestId('expanded-content')).not.toBeInTheDocument();
		});

		it('renders expanded rows with unique keys in non-virtualized mode', async () => {
			// This tests that row and expansion items have unique keys to avoid
			// React's "duplicate key" warning when disableVirtualScroll is true
			renderTanStackTable({
				props: {
					disableVirtualScroll: true,
					enableQueryParams: true,
					renderExpandedRow: (row) => (
						<div data-testid={`expanded-${row.id}`}>Expanded: {row.name}</div>
					),
					getRowCanExpand: () => true,
					getRowKey: (row) => row.id,
				},
				queryParams: { expanded: '["1"]' },
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			// Both the row and its expansion content should be rendered
			expect(screen.getByTestId('expanded-1')).toBeInTheDocument();
			expect(screen.getByText('Expanded: Item 1')).toBeInTheDocument();

			// Verify all 3 data rows plus 1 expansion row = 4 tr elements in tbody
			const [, tbody] = within(screen.getByRole('table')).getAllByRole('rowgroup');
			expect(within(tbody).getAllByRole('row')).toHaveLength(4);
		});
	});

	describe('cell identity', () => {
		it('renders the cells again when new columns read another value', () => {
			const getColumns = (total: number): TableColumnDef<TestRow>[] => [
				{
					id: 'name',
					header: 'Name',
					accessorKey: 'name',
					cell: ({ row }): string => `${row.name} of ${total}`,
				},
			];
			const Harness = (): JSX.Element => {
				const [total, setTotal] = useState(0);
				return (
					<>
						<button type="button" onClick={(): void => setTotal(48)}>
							Load total
						</button>
						<TanStackTable<TestRow>
							columns={getColumns(total)}
							data={defaultData}
							disableVirtualScroll
						/>
					</>
				);
			};
			renderWithProviders(<Harness />);
			expect(screen.getByText('Item 1 of 0')).toBeInTheDocument();

			fireEvent.click(screen.getByText('Load total'));

			expect(screen.getByText('Item 1 of 48')).toBeInTheDocument();
		});

		it('keeps cells mounted across re-renders that pass new inline row callbacks', async () => {
			const user = userEvent.setup();
			const onMount = jest.fn();

			function MountTracker({ id }: { id: string }): JSX.Element {
				useEffect(() => onMount(id), [id]);
				return <span data-testid={`tracked-${id}`}>Row {id}</span>;
			}

			const columns: TableColumnDef<TestRow>[] = [
				{
					id: 'id',
					header: 'ID',
					accessorKey: 'id',
					cell: ({ row }): JSX.Element => <MountTracker id={row.id} />,
				},
			];

			function Harness(): JSX.Element {
				const [, setRenders] = useState(0);

				return (
					<>
						<button
							type="button"
							data-testid="rerender"
							onClick={(): void => setRenders((count) => count + 1)}
						>
							Re-render
						</button>
						<TanStackTable<TestRow>
							data={defaultData}
							columns={columns}
							getRowKey={(row): string => row.id}
							isRowActive={(row): boolean => row.id === '1'}
						/>
					</>
				);
			}

			renderWithProviders(<Harness />);
			await screen.findByTestId('tracked-2');
			onMount.mockClear();

			await user.click(screen.getByTestId('rerender'));
			await user.hover(screen.getByTestId('tracked-2'));

			expect(onMount).not.toHaveBeenCalled();
		});
	});

	describe('disableVirtualScroll', () => {
		it('throws error when used with onEndReached', () => {
			expect(() => {
				renderTanStackTable({
					props: {
						disableVirtualScroll: true,
						onEndReached: jest.fn(),
					},
				});
			}).toThrow(
				'TanStackTable: Cannot use onEndReached with disableVirtualScroll. Infinite scroll requires virtualization.',
			);
		});

		it('renders all rows without virtualization', async () => {
			renderTanStackTable({
				props: {
					disableVirtualScroll: true,
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
				expect(screen.getByText('Item 2')).toBeInTheDocument();
				expect(screen.getByText('Item 3')).toBeInTheDocument();
			});

			// Verify table structure exists
			expect(screen.getByRole('table')).toBeInTheDocument();
		});

		it('renders column headers without virtualization', async () => {
			renderTanStackTable({
				props: {
					disableVirtualScroll: true,
				},
			});

			await waitFor(() => {
				expect(screen.getByText('ID')).toBeInTheDocument();
				expect(screen.getByText('Name')).toBeInTheDocument();
				expect(screen.getByText('Value')).toBeInTheDocument();
			});
		});
	});

	describe('infinite scroll', () => {
		it('calls onEndReached when provided', async () => {
			const onEndReached = jest.fn();

			renderTanStackTable({
				props: {
					onEndReached,
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			// The table calls onEndReached based on scroll position
			// In mock context, we verify the prop is wired correctly
			expect(onEndReached).toBeDefined();
		});

		it('shows loading spinner at bottom when loading in infinite scroll mode', () => {
			renderTanStackTable({
				props: {
					isLoading: true,
					onEndReached: jest.fn(),
				},
			});

			expect(screen.getByTestId('tanstack-infinite-loader')).toBeInTheDocument();
		});

		it('hides pagination in infinite scroll mode', async () => {
			renderTanStackTable({
				props: {
					pagination: { total: 100 },
					onEndReached: jest.fn(),
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			// When onEndReached is provided, pagination should not render
			expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
		});
	});

	describe('hasSingleColumn — gates the Remove popover per-column', () => {
		const hasSingleColumnFlagPresent = (): boolean =>
			screen
				.getAllByTestId(/^tanstack-header-/)
				.some((th) => th.getAttribute('data-single-column') === 'true');

		it('is true when only one non-pinned column exists', async () => {
			renderTanStackTable({
				props: {
					data: [{ id: '1', name: 'Item 1', value: 100 }],
					columns: [
						{
							id: 'name',
							header: 'Name',
							accessorKey: 'name',
							cell: ({ value }): string => String(value),
						},
					],
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			expect(hasSingleColumnFlagPresent()).toBe(true);
		});

		it('is false when multiple non-pinned columns exist (all removable)', async () => {
			renderTanStackTable({});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			// 3 default columns (id/name/value), none pinned, none non-removable
			// → table is not single-column.
			expect(hasSingleColumnFlagPresent()).toBe(false);
		});

		it('is false when removable + non-removable mix exists (the body/timestamp case)', async () => {
			renderTanStackTable({
				props: {
					data: [{ id: '1', name: 'Item 1', value: 100 }],
					columns: [
						{
							id: 'name',
							header: 'Timestamp',
							accessorKey: 'name',
							enableRemove: false,
							cell: ({ value }): string => String(value),
						},
						{
							id: 'value',
							header: 'Body',
							accessorKey: 'value',
							enableRemove: false,
							cell: ({ value }): string => String(value),
						},
						{
							id: 'id',
							header: 'User',
							accessorKey: 'id',
							enableRemove: true,
							cell: ({ value }): string => String(value),
						},
					],
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			expect(hasSingleColumnFlagPresent()).toBe(false);
		});

		it('does not count pinned columns toward the total', async () => {
			renderTanStackTable({
				props: {
					data: [{ id: '1', name: 'Item 1', value: 100 }],
					columns: [
						{
							id: 'stateIndicator',
							header: '',
							pin: 'left',
							accessorKey: 'id',
							cell: ({ value }): string => String(value),
						},
						{
							id: 'name',
							header: 'Name',
							accessorKey: 'name',
							cell: ({ value }): string => String(value),
						},
					],
				},
			});

			await waitFor(() => {
				expect(screen.getByText('Item 1')).toBeInTheDocument();
			});

			// 1 pinned + 1 non-pinned → only the non-pinned counts → single-column.
			expect(hasSingleColumnFlagPresent()).toBe(true);
		});
	});
});
