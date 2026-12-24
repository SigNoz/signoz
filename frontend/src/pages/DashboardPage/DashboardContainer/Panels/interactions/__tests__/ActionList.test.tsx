import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import { initialQueriesMap } from 'constants/queryBuilder';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import ActionList from '../components/ActionList';
import type { Action } from '../types';

jest.mock('../components/BreakoutPicker', () => ({
	__esModule: true,
	default: ({
		onPick,
	}: {
		onPick: (groupBy: { key: string }) => void;
	}): JSX.Element => (
		<button
			type="button"
			data-testid="breakout-option"
			onClick={(): void => onPick({ key: 'host.name' })}
		>
			host.name
		</button>
	),
}));

const [QUERY_DATA] = initialQueriesMap.traces.builder.queryData;

const header = {
	label: 'frontend',
	signal: TelemetrytypesSignalDTO.traces,
	color: '#abc',
};

describe('ActionList', () => {
	it('names the clicked item and runs a plain action', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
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
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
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
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onPick = jest.fn();
		render(
			<ActionList
				header={header}
				actions={[
					{
						id: 'breakout',
						testId: 'drilldown-breakout',
						label: 'Breakout by ..',
						breakout: { queryData: QUERY_DATA, onPick },
					},
				]}
			/>,
		);

		await user.click(screen.getByTestId('drilldown-breakout'));
		expect(screen.getByTestId('drilldown-breakout-back')).toBeInTheDocument();
		await user.click(screen.getByTestId('breakout-option'));

		expect(onPick).toHaveBeenCalledWith({ key: 'host.name' });
	});

	it("runs the current series' breakout after another series is picked", async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const breakoutFor = (onPick: jest.Mock): Action[] => [
			{
				id: 'breakout',
				testId: 'drilldown-breakout',
				label: 'Breakout by ..',
				breakout: { queryData: QUERY_DATA, onPick },
			},
		];
		const first = jest.fn();
		const second = jest.fn();
		const { rerender } = render(
			<ActionList header={header} actions={breakoutFor(first)} />,
		);
		await user.click(screen.getByTestId('drilldown-breakout'));

		rerender(<ActionList header={header} actions={breakoutFor(second)} />);
		await user.click(screen.getByTestId('breakout-option'));

		expect(second).toHaveBeenCalledWith({ key: 'host.name' });
		expect(first).not.toHaveBeenCalled();
	});

	it('names the signal above the clicked item', () => {
		render(<ActionList header={header} actions={[]} />);

		expect(screen.getByTestId('chart-tooltip-action-signal')).toHaveTextContent(
			'Traces',
		);
		expect(screen.getByTestId('chart-tooltip-action-label')).toHaveTextContent(
			'frontend',
		);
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

		expect(screen.getByTestId('loading')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
		expect(screen.getByTestId('blocked')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		await user.click(screen.getByTestId('loading'));
		await user.click(screen.getByTestId('blocked'));
		await expect(
			screen.findByText('no edit access'),
		).resolves.toBeInTheDocument();
		expect(run).not.toHaveBeenCalled();
	});
});
