import { GlobalTimeProvider, useGlobalTime } from 'store/globalTime';
import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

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
			<button
				type="button"
				data-testid="pick-custom"
				onClick={(): void => onTimeChange('custom', [5, 9])}
			>
				custom
			</button>
			<button
				type="button"
				data-testid="pick-30m"
				onClick={(): void => onTimeChange('30m')}
			>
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
	let click: (testId: string) => Promise<void>;

	beforeEach(() => {
		jest.useFakeTimers().setSystemTime(NOW);
		const user = userEvent.setup({
			...NO_DELAY_USER_EVENT,
			advanceTimers: jest.advanceTimersByTime,
		});
		click = (testId): Promise<void> => user.click(screen.getByTestId(testId));
		render(
			<GlobalTimeProvider name="public-test" initialTime="30m">
				<PublicTimeControls defaultTime="30m" />
				<WindowEnd />
			</GlobalTimeProvider>,
		);
	});

	afterEach(() => jest.useRealTimers());

	const REFRESHES = [
		['refresh', 'public-dashboard-refresh'],
		['picking the current range again', 'pick-30m'],
	];

	it.each(REFRESHES)('moves the window forward on %s', async (_, testId) => {
		wait(10_000);
		expect(windowEnd()).toBe(NOW.getTime());

		await click(testId);
		expect(windowEnd()).toBe(NOW.getTime() + 10_000);
	});

	it.each(REFRESHES)(
		'moves the window forward on %s between two auto refreshes',
		async (_, testId) => {
			await click('public-dashboard-auto-refresh');
			await click('public-dashboard-auto-refresh-toggle');
			wait(10_000);
			expect(windowEnd()).toBe(NOW.getTime());

			await click(testId);
			expect(windowEnd()).toBe(NOW.getTime() + 10_000);
		},
	);

	it('moves the window on the chosen interval, until a custom range is picked', async () => {
		await click('public-dashboard-auto-refresh');
		await click('public-dashboard-auto-refresh-toggle');
		wait(30_000);
		expect(windowEnd()).toBe(NOW.getTime() + 30_000);

		await click('public-dashboard-refresh-interval-5s');
		wait(5_000);
		expect(windowEnd()).toBe(NOW.getTime() + 35_000);

		await click('pick-custom');
		wait(60_000);
		expect(windowEnd()).toBe(9);
	});
});
