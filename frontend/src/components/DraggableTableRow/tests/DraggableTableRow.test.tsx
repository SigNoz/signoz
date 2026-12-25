import { render, screen } from '@testing-library/react';

import DraggableTableRow from '..';
import SortableTable from '../SortableTable';
import { dragRow } from './dragRow';

describe('DraggableTableRow', () => {
	it('renders a row without a key as a plain one', () => {
		render(
			<table>
				<tbody>
					<DraggableTableRow className="pipeline-row" style={{ opacity: 0.5 }}>
						<td>Cell</td>
					</DraggableTableRow>
				</tbody>
			</table>,
		);

		const plainRow = screen.getByRole('row', { name: 'Cell' });
		expect(plainRow).toHaveClass('pipeline-row');
		expect(plainRow).toHaveStyle({ opacity: 0.5 });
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
			<table>
				<tbody>
					{data.map(({ id }) => (
						<DraggableTableRow key={id} data-row-key={id}>
							<td>{id}</td>
						</DraggableTableRow>
					))}
				</tbody>
			</table>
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
