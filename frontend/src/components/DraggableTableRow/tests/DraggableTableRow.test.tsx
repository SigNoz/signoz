import { render, screen } from '@testing-library/react';
import { Table } from 'antd';

import DraggableTableRow from '..';
import SortableTable from '../SortableTable';
import { dragRow } from './dragRow';

beforeAll(() => {
	Object.defineProperty(window, 'matchMedia', {
		writable: true,
		value: jest.fn().mockImplementation((query) => ({
			matches: false,
			media: query,
			onchange: null,
			addListener: jest.fn(),
			removeListener: jest.fn(),
			addEventListener: jest.fn(),
			removeEventListener: jest.fn(),
			dispatchEvent: jest.fn(),
		})),
	});
});

describe('DraggableTableRow Snapshot test', () => {
	it('should render DraggableTableRow', async () => {
		const { asFragment } = render(
			<Table
				components={{
					body: {
						row: DraggableTableRow,
					},
				}}
				pagination={false}
			/>,
		);
		expect(asFragment()).toMatchSnapshot();
	});
});

const data = [{ id: 'first' }, { id: 'second' }, { id: 'third' }];

function renderRows(onMove: jest.Mock, disabled = false): void {
	render(
		<SortableTable
			rowKeys={data.map(({ id }) => id)}
			disabled={disabled}
			onMove={onMove}
		>
			<Table
				rowKey="id"
				columns={[{ key: 'id', dataIndex: 'id' }]}
				dataSource={data}
				components={{ body: { row: DraggableTableRow } }}
				pagination={false}
			/>
		</SortableTable>,
	);
}

const row = (id: string): HTMLElement => screen.getByRole('row', { name: id });

describe('DraggableTableRow dragging', () => {
	it('moves a row down', async () => {
		const onMove = jest.fn();
		renderRows(onMove);

		await dragRow(row('first'), row('third'));

		expect(onMove).toHaveBeenCalledTimes(1);
		expect(onMove).toHaveBeenCalledWith(0, 2);
	});

	it('moves a row up', async () => {
		const onMove = jest.fn();
		renderRows(onMove);

		await dragRow(row('third'), row('second'));

		expect(onMove).toHaveBeenCalledWith(2, 1);
	});

	it('does nothing when a row is dropped on itself', async () => {
		const onMove = jest.fn();
		renderRows(onMove);

		await dragRow(row('second'), row('second'));

		expect(onMove).not.toHaveBeenCalled();
	});

	it('does not move rows while disabled', async () => {
		const onMove = jest.fn();
		renderRows(onMove, true);

		await dragRow(row('first'), row('third'));

		expect(onMove).not.toHaveBeenCalled();
	});
});
