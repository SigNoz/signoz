import { GlobalTimeProvider, useGlobalTime } from 'store/globalTime';
import { act, fireEvent, render, screen } from 'tests/test-utils';

import PublicTimeControls from '../PublicTimeControls';

const NOW = new Date('2026-01-01T12:00:00Z');

jest.mock('container/TopNav/DateTimeSelectionV2', () => ({
	__esModule: true,
	default: ({
		onTimeChange,
	}: {
		onTimeChange: (interval: string, range?: [number, number]) => void;
	}): JSX.Element => (
		<>
			<button type="button" onClick={(): void => onTimeChange('custom', [5, 9])}>
				custom
			</button>
			<button type="button" onClick={(): void => onTimeChange('30m')}>
				last 30 minutes
			</button>
		</>
	),
}));

function WindowEnd(): JSX.Element {
	const maxTime = useGlobalTime((s) => s.lastComputedMinMax.maxTime);
	return <output data-testid="window-end">{maxTime / 1e6}</output>;
}

const windowEnd = (): number =>
	Number(screen.getByTestId('window-end').textContent);
const wait = (ms: number): void => {
	act(() => {
		jest.advanceTimersByTime(ms);
	});
};

describe('PublicTimeControls', () => {
	beforeEach(() => {
		jest.useFakeTimers().setSystemTime(NOW);
		render(
			<GlobalTimeProvider name="public-test" initialTime="30m">
				<PublicTimeControls defaultTime="30m" />
				<WindowEnd />
			</GlobalTimeProvider>,
		);
	});

	afterEach(() => jest.useRealTimers());

	it('moves the window forward on refresh', () => {
		wait(10_000);
		expect(windowEnd()).toBe(NOW.getTime());

		fireEvent.click(screen.getByTestId('public-dashboard-refresh'));
		expect(windowEnd()).toBe(NOW.getTime() + 10_000);
	});

	it('moves the window forward when the current range is picked again', () => {
		wait(10_000);
		fireEvent.click(screen.getByText('last 30 minutes'));
		expect(windowEnd()).toBe(NOW.getTime() + 10_000);
	});

	it('moves the window on the chosen interval, until a custom range is picked', () => {
		fireEvent.click(screen.getByTestId('public-dashboard-auto-refresh'));
		fireEvent.click(screen.getByRole('checkbox'));
		wait(30_000);
		expect(windowEnd()).toBe(NOW.getTime() + 30_000);

		fireEvent.click(screen.getByText('5 seconds'));
		wait(5_000);
		expect(windowEnd()).toBe(NOW.getTime() + 35_000);

		fireEvent.click(screen.getByText('custom'));
		wait(60_000);
		expect(windowEnd()).toBe(9);
	});
});
