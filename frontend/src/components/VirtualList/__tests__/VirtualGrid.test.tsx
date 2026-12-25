import { fireEvent, render, screen } from 'tests/test-utils';
import { mockVirtualListLayout } from 'tests/virtualListLayout';

import VirtualGrid from '../VirtualGrid';

const items = Array.from({ length: 300 }, (_, index) => `item-${index}`);

describe('VirtualGrid', () => {
	mockVirtualListLayout({ viewportHeight: 100, itemHeight: 20 });

	beforeEach(() => {
		render(
			<>
				<style>
					{'.cols { display: grid; grid-template-columns: 90px 90px 90px; }'}
				</style>
				<VirtualGrid
					data-testid="grid"
					data={items}
					getItemKey={(item): string => item}
					listClassName="cols"
					itemContent={(_, item): JSX.Element => <span data-testid={item} />}
				/>
			</>,
		);
	});

	it('mounts the rows in view, in the columns the stylesheet fits', () => {
		// 5 rows in view and 2 more ahead, 3 items each.
		expect(screen.getAllByTestId(/^item-/)).toHaveLength(21);
	});

	it('mounts further items as it scrolls', () => {
		const grid = screen.getByTestId('grid');
		grid.scrollTop = 50 * 20;
		fireEvent.scroll(grid);
		expect(screen.getByTestId('item-150')).toBeInTheDocument();
		expect(screen.queryByTestId('item-0')).not.toBeInTheDocument();
	});
});
