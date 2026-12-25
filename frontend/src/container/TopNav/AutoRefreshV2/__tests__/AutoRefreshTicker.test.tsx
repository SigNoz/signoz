import { act, render } from '@testing-library/react';
import set from 'api/browser/localstorage/set';
import { DASHBOARD_TIME_IN_DURATION } from 'constants/app';
import { setAppTime, watchAppTime } from 'tests/appTime';
import { TestRouter } from 'tests/router';

import AutoRefresh from '../index';
import AutoRefreshTicker from '../AutoRefreshTicker';

const PATHNAME = '/dashboard/test-id';
const APP_TIME = {
	minTime: 1700000000000000000,
	maxTime: 1700000000000000000,
	selectedTime: '15m',
};

function renderTicker(
	time: Parameters<typeof setAppTime>[0] = {},
): ReturnType<typeof watchAppTime> {
	setAppTime({ ...APP_TIME, ...time });
	const onApply = watchAppTime();

	render(
		<TestRouter initialRoute={PATHNAME}>
			<AutoRefreshTicker />
		</TestRouter>,
	);

	return onApply;
}

describe('AutoRefreshTicker', () => {
	beforeEach(() => {
		jest.useFakeTimers();
		localStorage.clear();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('advances the global time window on the interval persisted for the route', () => {
		set(DASHBOARD_TIME_IN_DURATION, JSON.stringify({ [PATHNAME]: '5s' }));

		const onApply = renderTicker();

		act(() => {
			jest.advanceTimersByTime(10_000);
		});

		expect(onApply).toHaveBeenCalledTimes(2);
	});

	it('does not tick when the route has no persisted interval', () => {
		const onApply = renderTicker();

		act(() => {
			jest.advanceTimersByTime(60_000);
		});

		expect(onApply).toHaveBeenCalledTimes(0);
	});

	it('does not tick while auto refresh is globally disabled', () => {
		set(DASHBOARD_TIME_IN_DURATION, JSON.stringify({ [PATHNAME]: '5s' }));

		const onApply = renderTicker({ isAutoRefreshDisabled: true });

		act(() => {
			jest.advanceTimersByTime(60_000);
		});

		expect(onApply).toHaveBeenCalledTimes(0);
	});

	it('does not tick on a custom time range', () => {
		set(DASHBOARD_TIME_IN_DURATION, JSON.stringify({ [PATHNAME]: '5s' }));

		const onApply = renderTicker({ selectedTime: 'custom' });

		act(() => {
			jest.advanceTimersByTime(60_000);
		});

		expect(onApply).toHaveBeenCalledTimes(0);
	});
});

// Mirrors DashboardContainer's swap: exactly one of the two must be ticking.
describe('AutoRefresh full screen handover', () => {
	beforeEach(() => {
		jest.useFakeTimers();
		localStorage.clear();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('keeps a single timer running across entering and leaving full screen', () => {
		set(DASHBOARD_TIME_IN_DURATION, JSON.stringify({ [PATHNAME]: '5s' }));

		setAppTime(APP_TIME);
		const onApply = watchAppTime();

		function Harness({ active }: { active: boolean }): JSX.Element {
			return active ? <AutoRefreshTicker /> : <AutoRefresh />;
		}

		const renderHarness = (active: boolean): JSX.Element => (
			<TestRouter initialRoute={PATHNAME}>
				<Harness active={active} />
			</TestRouter>
		);

		const { rerender } = render(renderHarness(false));

		act(() => {
			jest.advanceTimersByTime(10_000);
		});
		expect(onApply).toHaveBeenCalledTimes(2);

		rerender(renderHarness(true));
		act(() => {
			jest.advanceTimersByTime(10_000);
		});
		expect(onApply).toHaveBeenCalledTimes(4);

		rerender(renderHarness(false));
		act(() => {
			jest.advanceTimersByTime(10_000);
		});
		expect(onApply).toHaveBeenCalledTimes(6);
	});
});
