import { render, screen, userEvent, within } from 'tests/test-utils';

import DataCollectedTable from '../DataCollectedTable';

const columns = [
	{ key: 'name', title: 'Name' },
	{ key: 'unit', title: 'Unit' },
];

const buildRows = (count: number): { name: string; unit: string }[] =>
	Array.from({ length: count }, (_, index) => ({
		name: `metric-${index + 1}`,
		unit: 'bytes',
	}));

const renderTable = (count: number): void => {
	render(
		<DataCollectedTable
			testId="data-table"
			columns={columns}
			rows={buildRows(count)}
		/>,
	);
};

const bodyRows = (): HTMLElement[] =>
	within(screen.getByTestId('data-table')).getAllByRole('row').slice(1);

describe('DataCollectedTable', () => {
	it('shows every row without pagination when they fit in one page', () => {
		renderTable(20);

		expect(screen.getAllByRole('columnheader')).toHaveLength(2);
		expect(
			screen.getByRole('columnheader', { name: 'Name' }),
		).toBeInTheDocument();
		expect(
			screen.getByRole('columnheader', { name: 'Unit' }),
		).toBeInTheDocument();
		expect(bodyRows()).toHaveLength(20);
		expect(screen.queryByTestId('data-table-pagination')).not.toBeInTheDocument();
	});

	it('moves the rows past the first page to the next one', async () => {
		const user = userEvent.setup();
		renderTable(21);

		expect(bodyRows()).toHaveLength(20);

		await user.click(
			within(screen.getByTestId('data-table-pagination')).getByRole('button', {
				name: /next/i,
			}),
		);

		expect(bodyRows()).toHaveLength(1);
		expect(bodyRows()[0]).toHaveTextContent('metric-21');
	});

	it('says so when there is no data', () => {
		renderTable(0);

		expect(screen.getByTestId('data-table')).toHaveTextContent('No data');
	});
});
