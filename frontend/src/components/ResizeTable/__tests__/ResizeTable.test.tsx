import { useLayoutEffect } from 'react';
import {
	render,
	screen,
	userEvent,
	act,
	fireEvent,
	within,
} from 'tests/test-utils';

import ResizeTable from '../ResizeTable';

// Make debounce synchronous so onColumnWidthsChange fires immediately
jest.mock('lodash-es', () => ({
	...jest.requireActual('lodash-es'),
	debounce: (fn: (...args: any[]) => any): ((...args: any[]) => any) => fn,
}));

const baseColumns = [
	{ dataIndex: 'name', title: 'Name', width: 100 },
	{ dataIndex: 'value', title: 'Value', width: 100 },
];

const baseDataSource = [
	{ key: '1', name: 'Alice', value: 42 },
	{ key: '2', name: 'Bob', value: 99 },
];

function dragResizeHandle(index: number, distance: number): void {
	const handle = screen.getAllByTitle('Drag to resize column')[index];
	fireEvent.mouseDown(handle, { clientX: 0 });
	fireEvent.mouseMove(document, { clientX: distance });
	fireEvent.mouseUp(document, { clientX: distance });
}

function getColumnTexts(column: number): (string | null)[] {
	return screen
		.getAllByRole('row')
		.slice(1)
		.map((row) => within(row).getAllByRole('cell')[column].textContent);
}

describe('ResizeTable', () => {
	it('renders column headers and data rows', () => {
		render(
			<ResizeTable
				columns={baseColumns}
				dataSource={baseDataSource}
				rowKey="key"
			/>,
		);

		expect(screen.getByText('Name')).toBeInTheDocument();
		expect(screen.getByText('Value')).toBeInTheDocument();
		expect(screen.getByText('Alice')).toBeInTheDocument();
		expect(screen.getByText('Bob')).toBeInTheDocument();
	});

	it('overrides column widths from columnWidths prop and reports them via onColumnWidthsChange', () => {
		const onColumnWidthsChange = jest.fn();

		act(() => {
			render(
				<ResizeTable
					columns={baseColumns}
					dataSource={baseDataSource}
					rowKey="key"
					columnWidths={{ name: 250, value: 180 }}
					onColumnWidthsChange={onColumnWidthsChange}
				/>,
			);
		});

		expect(onColumnWidthsChange).toHaveBeenCalledWith(
			expect.objectContaining({ name: 250, value: 180 }),
		);
	});

	it('reports original column widths via onColumnWidthsChange when columnWidths prop is not provided', () => {
		const onColumnWidthsChange = jest.fn();

		act(() => {
			render(
				<ResizeTable
					columns={baseColumns}
					dataSource={baseDataSource}
					rowKey="key"
					onColumnWidthsChange={onColumnWidthsChange}
				/>,
			);
		});

		expect(onColumnWidthsChange).toHaveBeenCalledWith(
			expect.objectContaining({ name: 100, value: 100 }),
		);
	});

	it('does not call onColumnWidthsChange when it is not provided', () => {
		// Should render without errors and without attempting to call an undefined callback
		expect(() => {
			render(
				<ResizeTable
					columns={baseColumns}
					dataSource={baseDataSource}
					rowKey="key"
				/>,
			);
		}).not.toThrow();
	});

	it('only overrides the column that has a stored width, leaving others at their original width', () => {
		const onColumnWidthsChange = jest.fn();

		act(() => {
			render(
				<ResizeTable
					columns={baseColumns}
					dataSource={baseDataSource}
					rowKey="key"
					columnWidths={{ name: 250 }}
					onColumnWidthsChange={onColumnWidthsChange}
				/>,
			);
		});

		expect(onColumnWidthsChange).toHaveBeenCalledWith(
			expect.objectContaining({ name: 250, value: 100 }),
		);
	});

	it('does not call onColumnWidthsChange on re-render when widths have not changed', () => {
		const onColumnWidthsChange = jest.fn();

		const { rerender } = render(
			<ResizeTable
				columns={baseColumns}
				dataSource={baseDataSource}
				rowKey="key"
				onColumnWidthsChange={onColumnWidthsChange}
			/>,
		);

		expect(onColumnWidthsChange).toHaveBeenCalledTimes(1);
		onColumnWidthsChange.mockClear();

		rerender(
			<ResizeTable
				columns={baseColumns}
				dataSource={baseDataSource}
				rowKey="key"
				onColumnWidthsChange={onColumnWidthsChange}
			/>,
		);

		expect(onColumnWidthsChange).not.toHaveBeenCalled();
	});

	it('does not call onColumnWidthsChange when no column has a defined width', () => {
		const onColumnWidthsChange = jest.fn();

		render(
			<ResizeTable
				columns={[
					{ dataIndex: 'name', title: 'Name' },
					{ dataIndex: 'value', title: 'Value' },
				]}
				dataSource={baseDataSource}
				rowKey="key"
				onColumnWidthsChange={onColumnWidthsChange}
			/>,
		);

		expect(onColumnWidthsChange).not.toHaveBeenCalled();
	});

	it('calls onColumnWidthsChange with the new width after a column is resized', () => {
		const onColumnWidthsChange = jest.fn();

		render(
			<ResizeTable
				columns={baseColumns}
				dataSource={baseDataSource}
				rowKey="key"
				onColumnWidthsChange={onColumnWidthsChange}
			/>,
		);

		onColumnWidthsChange.mockClear();

		dragResizeHandle(0, 50);

		expect(onColumnWidthsChange).toHaveBeenCalledWith(
			expect.objectContaining({ name: 150, value: 100 }),
		);
	});

	it('does not affect other columns when only one column is resized', () => {
		const onColumnWidthsChange = jest.fn();

		render(
			<ResizeTable
				columns={baseColumns}
				dataSource={baseDataSource}
				rowKey="key"
				onColumnWidthsChange={onColumnWidthsChange}
			/>,
		);

		onColumnWidthsChange.mockClear();

		// Resize only the second column (value: 100 → 150), name should stay at 100
		dragResizeHandle(1, 50);

		expect(onColumnWidthsChange).toHaveBeenCalledWith(
			expect.objectContaining({ name: 100, value: 150 }),
		);
	});

	it('has its columns in the first commit', () => {
		const onFirstCommit = jest.fn();
		function Harness(): JSX.Element {
			useLayoutEffect(() => {
				onFirstCommit(screen.queryByText('Alice') !== null);
			}, []);
			return (
				<ResizeTable
					columns={baseColumns}
					dataSource={baseDataSource}
					rowKey="key"
				/>
			);
		}

		render(<Harness />);

		expect(onFirstCommit.mock.calls).toStrictEqual([[true]]);
	});

	it('shows the empty text when there are no rows', () => {
		render(
			<ResizeTable
				columns={baseColumns}
				dataSource={[]}
				locale={{ emptyText: 'Nothing here' }}
			/>,
		);

		expect(screen.getByText('Nothing here')).toBeInTheDocument();
	});

	it('hides the header row when showHeader is false', () => {
		render(
			<ResizeTable
				columns={baseColumns}
				dataSource={baseDataSource}
				showHeader={false}
			/>,
		);

		expect(screen.queryByText('Name')).not.toBeInTheDocument();
		expect(screen.getByText('Alice')).toBeInTheDocument();
	});

	it('sorts the rows with the column sorter and reports the sort', async () => {
		const user = userEvent.setup();
		const onChange = jest.fn();

		render(
			<ResizeTable
				columns={[
					baseColumns[0],
					{
						...baseColumns[1],
						key: 'value',
						sorter: (a: { value: number }, b: { value: number }): number =>
							a.value - b.value,
						defaultSortOrder: 'descend',
					},
				]}
				dataSource={baseDataSource}
				onChange={onChange}
			/>,
		);

		expect(getColumnTexts(0)).toStrictEqual(['Bob', 'Alice']);

		await user.click(screen.getByText('Value'));
		await user.click(screen.getByText('Value'));

		expect(getColumnTexts(0)).toStrictEqual(['Alice', 'Bob']);
		expect(onChange).toHaveBeenLastCalledWith(
			expect.anything(),
			expect.anything(),
			expect.objectContaining({ columnKey: 'value', order: 'ascend' }),
		);
	});

	it('filters the rows with the keys the dropdown confirms', async () => {
		const user = userEvent.setup();

		render(
			<ResizeTable
				columns={[
					{
						...baseColumns[0],
						filterDropdown: ({ setSelectedKeys, confirm }): JSX.Element => (
							<>
								<button type="button" onClick={(): void => setSelectedKeys(['Bob'])}>
									Pick Bob
								</button>
								<button type="button" onClick={(): void => confirm()}>
									Apply
								</button>
							</>
						),
						onFilter: (value, record: { name: string }): boolean =>
							record.name === value,
					},
				]}
				dataSource={baseDataSource}
			/>,
		);

		await user.click(screen.getByRole('button', { name: 'Filter Name' }));
		await user.click(await screen.findByText('Pick Bob'));
		expect(screen.getByText('Alice')).toBeInTheDocument();

		await user.click(screen.getByText('Apply'));
		expect(screen.queryByText('Alice')).not.toBeInTheDocument();
		expect(getColumnTexts(0)).toStrictEqual(['Bob']);
	});

	it('shows the empty text when a filter matches no row', async () => {
		const user = userEvent.setup();

		render(
			<ResizeTable
				columns={[
					{
						...baseColumns[0],
						filterDropdown: ({ setSelectedKeys, confirm }): JSX.Element => (
							<button
								type="button"
								onClick={(): void => {
									setSelectedKeys(['Nobody']);
									confirm();
								}}
							>
								Apply
							</button>
						),
						onFilter: (value, record: { name: string }): boolean =>
							record.name === value,
					},
				]}
				dataSource={baseDataSource}
				locale={{ emptyText: 'Nothing here' }}
			/>,
		);

		await user.click(screen.getByRole('button', { name: 'Filter Name' }));
		await user.click(await screen.findByText('Apply'));

		await expect(screen.findByText('Nothing here')).resolves.toBeInTheDocument();
		expect(screen.queryByText('Alice')).not.toBeInTheDocument();
	});

	it('does not call a column render with a placeholder row while it loads', () => {
		const renderCell = jest.fn((value: unknown) => String(value));
		const columns = [{ dataIndex: 'name', title: 'Name', render: renderCell }];
		const { rerender } = render(
			<ResizeTable columns={columns} dataSource={[]} loading />,
		);

		expect(renderCell).not.toHaveBeenCalled();

		rerender(<ResizeTable columns={columns} dataSource={baseDataSource} />);
		expect(screen.getByText('Alice')).toBeInTheDocument();
	});

	it('splits the rows into pages', async () => {
		const user = userEvent.setup();

		render(
			<ResizeTable
				columns={baseColumns}
				dataSource={baseDataSource}
				pagination={{ defaultPageSize: 1 }}
			/>,
		);

		expect(getColumnTexts(0)).toStrictEqual(['Alice']);
		await user.click(screen.getByText('2'));
		expect(getColumnTexts(0)).toStrictEqual(['Bob']);
	});

	it('calls the row click handler with the record', async () => {
		const user = userEvent.setup();
		const onClick = jest.fn();

		render(
			<ResizeTable
				columns={baseColumns}
				dataSource={baseDataSource}
				onRow={(record): { onClick: () => void } => ({
					onClick: (): void => onClick(record.name),
				})}
			/>,
		);

		await user.click(screen.getByText('Bob'));
		expect(onClick).toHaveBeenCalledWith('Bob');
	});

	it('re-renders the cells when only a render closure changes', () => {
		const getColumns = (
			suffix: string,
		): { dataIndex: string; render: (value: unknown) => string }[] => [
			{ dataIndex: 'name', render: (value) => `${String(value)} ${suffix}` },
		];
		const { rerender } = render(
			<ResizeTable columns={getColumns('one')} dataSource={baseDataSource} />,
		);
		expect(screen.getByText('Alice one')).toBeInTheDocument();

		rerender(
			<ResizeTable columns={getColumns('two')} dataSource={baseDataSource} />,
		);
		expect(screen.getByText('Alice two')).toBeInTheDocument();
	});
});
