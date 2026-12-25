jest.mock('hooks/useDarkMode', () => ({
	useIsDarkMode: (): boolean => false,
}));

import { createRef } from 'react';
import { act, fireEvent, screen, waitFor } from 'tests/test-utils';

import TanStackTable from '../index';
import type { TanStackTableHandle, TanStackTableProps } from '../types';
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
	ref?: React.Ref<TanStackTableHandle>,
): ReturnType<typeof renderWithProviders> =>
	renderWithProviders(
		<TanStackTable<TestRow> {...baseProps} {...props} ref={ref} />,
	);

const scrollTableTo = (top: number): void => {
	const scroller = screen.getByTestId('table');
	scroller.scrollTop = top;
	fireEvent.scroll(scroller);
};

describe('TanStackTableView scroll commands', () => {
	it('centres the active row on open', async () => {
		renderTable({ activeRowIndex: 600 });

		await expect(screen.findByTestId('row-600')).resolves.toBeInTheDocument();
		await waitFor(() =>
			expect(screen.getByTestId('table').scrollTop).toBe(
				600 * ROW_HEIGHT + (ROW_HEIGHT - 500) / 2,
			),
		);
	});

	it.each([
		['start', 700 * ROW_HEIGHT],
		['center', 700 * ROW_HEIGHT + (ROW_HEIGHT - 500) / 2],
		['end', 700 * ROW_HEIGHT + ROW_HEIGHT - 500],
	] as const)('scrolls to an index aligned to %s', async (align, top) => {
		const ref = createRef<TanStackTableHandle>();
		renderTable({}, ref);
		await screen.findByTestId('row-0');

		act(() => ref.current?.scrollToIndex({ index: 700, align }));

		await expect(screen.findByTestId('row-700')).resolves.toBeInTheDocument();
		expect(screen.getByTestId('table').scrollTop).toBe(top);
	});

	it('returns to the top when the handle changes page', async () => {
		const ref = createRef<TanStackTableHandle>();
		renderTable({ pagination: { total: 2000, defaultLimit: 1000 } }, ref);
		await screen.findByTestId('row-0');
		scrollTableTo(500 * ROW_HEIGHT);
		await screen.findByTestId('row-500');

		act(() => ref.current?.goToPage(2));

		await expect(screen.findByTestId('row-0')).resolves.toBeInTheDocument();
		expect(screen.getByTestId('table').scrollTop).toBe(0);
	});
});
