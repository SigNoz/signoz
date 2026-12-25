import { useState } from 'react';
import { render, screen, userEvent } from 'tests/test-utils';

import RecordTable from '../RecordTable';
import type { RecordColumn } from '../types';

type Row = { key: number; count: number };

const COLUMNS: RecordColumn<Row>[] = [
	{
		key: 'count',
		title: 'Count',
		dataIndex: 'count',
		sorter: (a, b): number => a.count - b.count,
		onCell: (row) => ({ style: { width: row.count } }),
	},
];
const ROWS = [3, 1, 2].map((count, key) => ({ key, count }));

function PagedTable(): JSX.Element {
	const [page, setPage] = useState(2);
	return (
		<RecordTable
			columns={COLUMNS}
			rows={ROWS}
			pagination={{
				page,
				pageSize: 2,
				onPageChange: setPage,
				onPageSizeChange: jest.fn(),
			}}
		/>
	);
}

const cells = (): (string | null)[] =>
	screen.getAllByRole('cell').map((cell) => cell.textContent);

describe('RecordTable', () => {
	it('sorts ascending, descending, then back to the given order', async () => {
		const user = userEvent.setup();
		render(<RecordTable columns={COLUMNS} rows={ROWS} />);
		const header = screen.getByRole('columnheader', { name: 'Count' });
		const button = screen.getByRole('button', { name: 'Count' });

		await user.click(button);
		expect(cells()).toStrictEqual(['1', '2', '3']);
		expect(header).toHaveAttribute('aria-sort', 'ascending');

		await user.click(button);
		expect(cells()).toStrictEqual(['3', '2', '1']);
		expect(header).toHaveAttribute('aria-sort', 'descending');

		await user.click(button);
		expect(cells()).toStrictEqual(['3', '1', '2']);
		expect(header).toHaveAttribute('aria-sort', 'none');
	});

	it('sorts every page and returns to the first one', async () => {
		const user = userEvent.setup();
		render(<PagedTable />);
		expect(cells()).toStrictEqual(['2']);

		await user.click(screen.getByRole('button', { name: 'Count' }));

		expect(cells()).toStrictEqual(['1', '2']);
	});

	it('scrolls back to the top on a sort and on a page change', async () => {
		const user = userEvent.setup();
		render(<PagedTable />);
		const scrollArea = screen.getByTestId('record-table-scroll-area');

		scrollArea.scrollTop = 120;
		await user.click(screen.getByRole('button', { name: 'Count' }));
		expect(scrollArea.scrollTop).toBe(0);

		scrollArea.scrollTop = 120;
		await user.click(screen.getByRole('button', { name: /next/i }));
		expect(scrollArea.scrollTop).toBe(0);
	});
});
