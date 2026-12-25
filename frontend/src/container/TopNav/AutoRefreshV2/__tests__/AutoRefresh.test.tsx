import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import set from 'api/browser/localstorage/set';
import { DASHBOARD_TIME_IN_DURATION } from 'constants/app';
import { setAppTime, watchAppTime } from 'tests/appTime';
import { TestRouter } from 'tests/router';

import AutoRefresh from '../index';

const PATHNAME = '/dashboard/test-id';
const APP_TIME = {
	minTime: 1700000000000000000,
	maxTime: 1700000000000000000,
	selectedTime: '15m',
};

function renderAutoRefresh(
	time: Parameters<typeof setAppTime>[0] = {},
	props: { disabled?: boolean } = {},
): ReturnType<typeof watchAppTime> {
	setAppTime({ ...APP_TIME, ...time });
	const onApply = watchAppTime();

	render(
		<TestRouter initialRoute={PATHNAME}>
			<AutoRefresh {...props} />
		</TestRouter>,
	);

	return onApply;
}

describe('AutoRefresh', () => {
	beforeEach(() => {
		jest.useFakeTimers();
		localStorage.clear();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('renders the trigger and ticks on the persisted interval', () => {
		set(DASHBOARD_TIME_IN_DURATION, JSON.stringify({ [PATHNAME]: '5s' }));

		const onApply = renderAutoRefresh();

		expect(screen.getByTitle('Set auto refresh')).toBeInTheDocument();

		act(() => {
			jest.advanceTimersByTime(15_000);
		});

		expect(onApply).toHaveBeenCalledTimes(3);
	});

	it('does not tick when auto refresh was never enabled for the route', () => {
		const onApply = renderAutoRefresh();

		act(() => {
			jest.advanceTimersByTime(60_000);
		});

		expect(onApply).toHaveBeenCalledTimes(0);
	});

	it('does not tick while the disabled prop is set', () => {
		set(DASHBOARD_TIME_IN_DURATION, JSON.stringify({ [PATHNAME]: '5s' }));

		const onApply = renderAutoRefresh({}, { disabled: true });

		act(() => {
			jest.advanceTimersByTime(60_000);
		});

		expect(onApply).toHaveBeenCalledTimes(0);
	});

	it('renders nothing on a custom time range', () => {
		set(DASHBOARD_TIME_IN_DURATION, JSON.stringify({ [PATHNAME]: '5s' }));

		const onApply = renderAutoRefresh({ selectedTime: 'custom' });

		expect(screen.queryByTitle('Set auto refresh')).not.toBeInTheDocument();

		act(() => {
			jest.advanceTimersByTime(60_000);
		});

		expect(onApply).toHaveBeenCalledTimes(0);
	});
});

describe('AutoRefresh disabled checkbox', () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it('explains why it is disabled and ignores clicks', async () => {
		const user = userEvent.setup();
		const onApply = renderAutoRefresh({ isAutoRefreshDisabled: true });

		await user.click(screen.getByTitle('Set auto refresh'));
		const checkbox = await screen.findByRole('checkbox', {
			name: 'Auto Refresh',
		});
		expect(checkbox).toHaveAttribute('aria-disabled', 'true');

		await user.hover(checkbox);
		await expect(
			screen.findByText('Auto refresh is not available for a custom time range'),
		).resolves.toBeInTheDocument();

		await user.click(checkbox);

		expect(checkbox).not.toBeChecked();
		expect(localStorage.getItem(DASHBOARD_TIME_IN_DURATION)).toBeNull();
		expect(onApply).toHaveBeenCalledTimes(0);
	});
});
