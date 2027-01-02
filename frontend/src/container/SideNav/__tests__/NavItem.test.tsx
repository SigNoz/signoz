import { render, screen } from 'tests/test-utils';

import NavItem from '../NavItem/NavItem';
import { SidebarItem } from '../sideNav.types';

const ITEM: SidebarItem = {
	key: '/audit-logs',
	label: 'Audit Logs',
	isBeta: true,
	itemKey: 'audit-logs',
};

describe('NavItem', () => {
	it('tags a beta item with a yellow Demo badge', () => {
		render(
			<NavItem
				item={ITEM}
				isActive={false}
				isDisabled={false}
				onClick={jest.fn()}
			/>,
		);

		const badge = screen.getByTestId('nav-item-demo-audit-logs');
		expect(badge).toHaveTextContent('Demo');
		expect(badge).toHaveAttribute('data-color', 'warning');
	});
});
