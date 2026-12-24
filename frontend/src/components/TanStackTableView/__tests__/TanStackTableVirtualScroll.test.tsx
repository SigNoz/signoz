jest.mock('hooks/useDarkMode', () => ({
	useIsDarkMode: (): boolean => false,
}));

import { fireEvent, screen, waitFor } from 'tests/test-utils';

import TanStackTable from '../index';
import type { TanStackTableProps } from '../types';
import { defaultColumns, renderWithProviders, TestRow } from './testUtils';

const ROW_HEIGHT = 50;

const makeRows = (count: number): TestRow[] =>
	Array.from({ length: count }, (_, index) => ({
		id: `row-${index}`,
		name: `Item ${index}`,
		value: index,
	}));

const baseProps: TanStackTableProps<TestRow> = {
	data: makeRows(1000),
	columns: defaultColumns,
	getRowTestId: (row) => row.id,
	testId: 'table',
};

const renderTable = (
	props: Partial<TanStackTableProps<TestRow>> = {},
): ReturnType<typeof renderWithProviders> =>
	renderWithProviders(<TanStackTable<TestRow> {...baseProps} {...props} />);

const scrollTableTo = (top: number): void => {
	const scroller = screen.getByTestId('table');
	scroller.scrollTop = top;
	fireEvent.scroll(scroller);
};

describe('TanStackTableView virtual scroll', () => {
	it('renders only the rows near the viewport', async () => {
		renderTable();

		await expect(screen.findByTestId('row-0')).resolves.toBeVisible();
		expect(screen.getByTestId('row-9')).toBeInTheDocument();
		expect(screen.queryByTestId('row-100')).not.toBeInTheDocument();
	});

	it('swaps the rendered rows on scroll and keeps their index', async () => {
		renderTable();
		await screen.findByTestId('row-0');

		scrollTableTo(500 * ROW_HEIGHT);

		await expect(screen.findByTestId('row-500')).resolves.toHaveAttribute(
			'data-index',
			'500',
		);
		expect(screen.getByTestId('row-509')).toBeInTheDocument();
		expect(screen.queryByTestId('row-0')).not.toBeInTheDocument();
	});

	it('keeps rows rendered 500px past both edges', async () => {
		renderTable();
		await screen.findByTestId('row-0');

		scrollTableTo(500 * ROW_HEIGHT);

		await expect(screen.findByTestId('row-491')).resolves.toBeInTheDocument();
		expect(screen.getByTestId('row-518')).toBeInTheDocument();
	});

	it('keeps the header outside the virtualized rows', async () => {
		renderTable();
		await screen.findByTestId('row-0');

		scrollTableTo(500 * ROW_HEIGHT);
		await screen.findByTestId('row-500');

		expect(screen.getByTestId('tanstack-header-name')).toBeInTheDocument();
	});

	it('gives an expansion its own index after its row', async () => {
		renderTable({
			enableQueryParams: false,
			renderExpandedRow: (row) => (
				<div data-testid={`expanded-${row.id}`}>{row.name}</div>
			),
			columns: [
				{
					id: 'expand',
					header: '',
					cell: ({ row, toggleExpanded }): JSX.Element => (
						<button
							type="button"
							data-testid={`toggle-${row.id}`}
							onClick={toggleExpanded}
						>
							Toggle
						</button>
					),
				},
				...defaultColumns,
			],
		});

		fireEvent.click(await screen.findByTestId('toggle-row-2'));

		await expect(
			screen.findByTestId('expanded-row-2'),
		).resolves.toBeInTheDocument();
		expect(screen.getByTestId('row-2')).toHaveAttribute('data-index', '2');
		expect(screen.getByTestId('row-3')).toHaveAttribute('data-index', '4');
	});

	describe('onEndReached', () => {
		it('waits until the last row is rendered, and reports it once', async () => {
			const onEndReached = jest.fn();
			renderTable({ onEndReached });
			await screen.findByTestId('row-0');
			expect(onEndReached).not.toHaveBeenCalled();

			scrollTableTo(990 * ROW_HEIGHT);
			await screen.findByTestId('row-999');
			scrollTableTo(989 * ROW_HEIGHT);
			scrollTableTo(990 * ROW_HEIGHT);

			expect(onEndReached).toHaveBeenCalledTimes(1);
			expect(onEndReached).toHaveBeenCalledWith(999);
		});

		it('reports again when a new page is still short of the viewport', async () => {
			const onEndReached = jest.fn();
			const { rerender } = renderTable({ data: makeRows(3), onEndReached });
			await waitFor(() => expect(onEndReached).toHaveBeenLastCalledWith(2));

			rerender(
				<TanStackTable<TestRow>
					{...baseProps}
					data={makeRows(5)}
					onEndReached={onEndReached}
				/>,
			);

			await waitFor(() => expect(onEndReached).toHaveBeenLastCalledWith(4));
			expect(onEndReached).toHaveBeenCalledTimes(2);
		});
	});
});
