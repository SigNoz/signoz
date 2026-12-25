import { useEffect, useLayoutEffect } from 'react';
import ROUTES from 'constants/routes';
import { render, screen } from 'tests/test-utils';

import { RoutePage } from '../RoutePage';

function isPageInFirstCommit(initialRoute: string): boolean {
	const onFirstCommit = jest.fn();
	const Page = (): JSX.Element => <div data-testid="page" />;
	function Harness(): JSX.Element {
		useLayoutEffect(() => {
			onFirstCommit(screen.queryByTestId('page') !== null);
		}, []);
		return <RoutePage component={Page} />;
	}

	render(<Harness />, undefined, { initialRoute });

	expect(screen.getByTestId('page')).toBeInTheDocument();
	return onFirstCommit.mock.calls[0][0];
}

describe('RoutePage', () => {
	it('mounts the page a step after the top nav', () => {
		expect(isPageInFirstCommit(ROUTES.APPLICATION)).toBe(false);
	});

	it('renders the page after the effects of the top nav', () => {
		const order: string[] = [];
		function TopNav(): null {
			useEffect(() => {
				order.push('top nav effect');
			}, []);
			return null;
		}
		function Page(): null {
			order.push('page render');
			return null;
		}

		render(
			<>
				<TopNav />
				<RoutePage component={Page} />
			</>,
			undefined,
			{ initialRoute: ROUTES.APPLICATION },
		);

		expect(order.slice(0, 2)).toStrictEqual(['top nav effect', 'page render']);
	});

	it('mounts the page at once where there is no top nav', () => {
		expect(isPageInFirstCommit(ROUTES.ALL_DASHBOARD)).toBe(true);
	});
});
