import { useLayoutEffect } from 'react';
import { DashboardtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { render, screen } from 'tests/test-utils';

import DeferredActionsPopover from './DeferredActionsPopover';

describe('DeferredActionsPopover', () => {
	it('mounts the menu after the row has painted', () => {
		const onFirstCommit = jest.fn();
		function Row(): JSX.Element {
			useLayoutEffect(() => {
				onFirstCommit(screen.queryByTestId('dashboard-action-icon') !== null);
			}, []);
			return (
				<DeferredActionsPopover
					link="/dashboard/1"
					dashboardId="1"
					dashboardName="Checkout"
					source={DashboardtypesSourceDTO.user}
					isLocked={false}
					tags={[]}
					onView={jest.fn()}
				/>
			);
		}

		render(<Row />);

		expect(onFirstCommit.mock.calls[0]).toStrictEqual([false]);
		expect(screen.getByTestId('dashboard-action-icon')).toBeInTheDocument();
	});
});
