import { render, screen } from '@testing-library/react';
import { useDrag, useDrop } from 'react-dnd';

import DraggableTableRow from '..';

jest.mock('react-dnd', () => ({
	useDrop: jest.fn().mockImplementation(() => [jest.fn(), jest.fn(), jest.fn()]),
	useDrag: jest.fn().mockImplementation(() => [jest.fn(), jest.fn(), jest.fn()]),
}));

describe('DraggableTableRow', () => {
	it('renders a table row and moves the dropped row to its index', () => {
		const moveRow = jest.fn();

		render(
			<table>
				<tbody>
					<DraggableTableRow
						index={2}
						moveRow={moveRow}
						className="pipeline-row"
						style={{ opacity: 0.5 }}
						data-testid="row"
					>
						<td>Cell</td>
					</DraggableTableRow>
				</tbody>
			</table>,
		);

		const row = screen.getByTestId('row');
		expect(row.tagName).toBe('TR');
		expect(row).toHaveClass('pipeline-row');
		expect(row).toHaveStyle({ opacity: 0.5 });
		expect(row).toHaveTextContent('Cell');

		expect(jest.mocked(useDrag)).toHaveBeenCalledWith(
			expect.objectContaining({ type: 'DraggableTableRow', item: { index: 2 } }),
		);
		const [dropConfig] = jest.mocked(useDrop).mock.calls[0];
		if (typeof dropConfig === 'function' || !dropConfig.drop) {
			throw new Error('expected a drop handler');
		}
		Reflect.apply(dropConfig.drop, undefined, [{ index: 0 }]);
		expect(moveRow).toHaveBeenCalledWith(0, 2);
	});
});
