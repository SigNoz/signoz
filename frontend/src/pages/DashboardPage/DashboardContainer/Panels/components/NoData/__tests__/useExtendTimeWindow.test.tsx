import { act, renderHook } from '@testing-library/react';
import { ReactNode } from 'react';
import { setAppTime, watchAppTime } from 'tests/appTime';
import { TestRouter } from 'tests/router';

import { useExtendTimeWindow } from '../useExtendTimeWindow';

const mockSafeNavigate = jest.fn();
jest.mock('hooks/useSafeNavigate', () => ({
	useSafeNavigate: (): { safeNavigate: jest.Mock } => ({
		safeNavigate: mockSafeNavigate,
	}),
}));

const NS_PER_MS = 1e6;
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

// A window anchored in the past so the zoom-out ladder is deterministic (real
// Date.now() is far ahead, so it always center-anchors into a custom range).
const PAST_END_MS = 1_600_003_600_000;

function setup(time: Parameters<typeof setAppTime>[0]): {
	result: { current: ReturnType<typeof useExtendTimeWindow> };
	onApply: ReturnType<typeof watchAppTime>;
} {
	setAppTime(time);
	const onApply = watchAppTime();
	const { result } = renderHook(() => useExtendTimeWindow(), {
		wrapper: ({ children }: { children: ReactNode }): JSX.Element => (
			<TestRouter>{children}</TestRouter>
		),
	});
	return { result, onApply };
}

describe('useExtendTimeWindow', () => {
	beforeEach(() => {
		mockSafeNavigate.mockClear();
	});

	it('reports it can extend and applies a wider range', () => {
		const { result, onApply } = setup({
			selectedTime: '30m',
			minTime: (PAST_END_MS - 30 * MINUTE_MS) * NS_PER_MS,
			maxTime: PAST_END_MS * NS_PER_MS,
		});

		expect(result.current.canExtend).toBe(true);
		expect(result.current.actionLabel).toBe('Extend time range');

		act(() => result.current.extend());

		expect(onApply).toHaveBeenCalledTimes(1);
		const { minTime, maxTime } = onApply.mock.calls[0][0];
		expect(maxTime - minTime).toBeGreaterThan(30 * MINUTE_MS * NS_PER_MS);
		expect(mockSafeNavigate).toHaveBeenCalledTimes(1);
	});

	it('cannot extend past the widest window', () => {
		const { result, onApply } = setup({
			selectedTime: 'custom',
			minTime: (PAST_END_MS - 40 * DAY_MS) * NS_PER_MS,
			maxTime: PAST_END_MS * NS_PER_MS,
		});

		expect(result.current.canExtend).toBe(false);
		expect(result.current.actionLabel).toBeNull();

		act(() => result.current.extend());
		expect(onApply).not.toHaveBeenCalled();
		expect(mockSafeNavigate).not.toHaveBeenCalled();
	});
});
