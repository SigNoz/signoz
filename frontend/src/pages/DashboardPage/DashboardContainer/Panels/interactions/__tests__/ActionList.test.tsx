import { render, screen, userEvent, within } from 'tests/test-utils';

import ActionList from '../components/ActionList';
import type { Action } from '../types';

jest.mock('../components/BreakoutPicker', () => ({
	__esModule: true,
	default: ({
		onPick,
	}: {
		onPick: (groupBy: { key: string }) => void;
	}): JSX.Element => (
		<button type="button" onClick={(): void => onPick({ key: 'host.name' })}>
			host.name
		</button>
	),
}));

const header = { label: 'frontend', kind: 'traces', color: '#abc' };

describe('ActionList', () => {
	it('names the clicked item and runs a plain action', async () => {
		const user = userEvent.setup();
		const run = jest.fn();
		render(
			<ActionList
				header={header}
				actions={[
					{
						id: 'view-logs',
						testId: 'drilldown-view-logs',
						label: 'View in Logs',
						run,
					},
				]}
			/>,
		);

		expect(screen.getByTestId('chart-tooltip-action-label')).toHaveTextContent(
			'frontend',
		);
		await user.click(screen.getByTestId('drilldown-view-logs'));

		expect(run).toHaveBeenCalledTimes(1);
	});

	it('opens children as a stack and returns with the back row', async () => {
		const user = userEvent.setup();
		const set = jest.fn();
		const actions: Action[] = [
			{
				id: 'dashboard-variables',
				testId: 'drilldown-dashboard-variables',
				label: 'Dashboard Variables',
				children: [
					{ id: 'set', testId: 'drilldown-var-set', label: 'Set', run: set },
				],
			},
		];
		render(<ActionList header={header} actions={actions} />);

		await user.click(screen.getByTestId('drilldown-dashboard-variables'));
		expect(
			screen.queryByTestId('chart-tooltip-action-label'),
		).not.toBeInTheDocument();
		await user.click(screen.getByTestId('drilldown-var-set'));
		expect(set).toHaveBeenCalled();

		await user.click(screen.getByTestId('drilldown-dashboard-variables-back'));
		expect(
			screen.getByTestId('drilldown-dashboard-variables'),
		).toBeInTheDocument();
	});

	it('opens the breakout picker and hands the pick to the action', async () => {
		const user = userEvent.setup();
		const onPick = jest.fn();
		render(
			<ActionList
				header={header}
				actions={[
					{
						id: 'breakout',
						testId: 'drilldown-breakout',
						label: 'Breakout by ..',
						breakout: { queryData: {} as never, onPick },
					},
				]}
			/>,
		);

		await user.click(screen.getByTestId('drilldown-breakout'));
		expect(screen.getByTestId('drilldown-breakout-back')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'host.name' }));

		expect(onPick).toHaveBeenCalledWith({ key: 'host.name' });
	});

	it('disables a loading or disabled action, with its reason as a tooltip', async () => {
		const run = jest.fn();
		render(
			<ActionList
				header={header}
				actions={[
					{ id: 'a', testId: 'loading', label: 'Loading', state: 'loading', run },
					{
						id: 'b',
						testId: 'blocked',
						label: 'Blocked',
						state: 'disabled',
						disabledReason: 'no edit access',
						run,
					},
				]}
			/>,
		);

		const list = screen.getByTestId('chart-tooltip-action-list');
		const buttons = within(list).getAllByRole('button');
		expect(
			buttons.map((button) => button.hasAttribute('disabled')),
		).toStrictEqual([true, true]);
		await userEvent.setup().click(screen.getByTestId('blocked'));
		expect(run).not.toHaveBeenCalled();
	});
});
