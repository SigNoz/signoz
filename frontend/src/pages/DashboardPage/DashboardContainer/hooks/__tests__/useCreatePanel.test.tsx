import { act, renderHook } from '@testing-library/react';
import { NANO_SECOND_MULTIPLIER } from 'store/globalTime';
import { setAppTime } from 'tests/appTime';

import { useCreatePanel } from '../useCreatePanel';

const mockSafeNavigate = jest.fn();
jest.mock('hooks/useSafeNavigate', () => ({
	useSafeNavigate: (): { safeNavigate: jest.Mock } => ({
		safeNavigate: mockSafeNavigate,
	}),
}));

jest.mock('../../store/useDashboardStore', () => ({
	useDashboardStore: (selector: (state: unknown) => unknown): unknown =>
		selector({ dashboardId: 'dash-1' }),
}));

describe('useCreatePanel', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		setAppTime({ selectedTime: '30m', minTime: 0, maxTime: 0 });
	});

	it('carries the relative time window onto the new-panel route', () => {
		setAppTime({ selectedTime: '6h', minTime: 0, maxTime: 0 });
		const { result } = renderHook(() => useCreatePanel());
		act(() => {
			result.current.createPanel('timeSeries' as never, {
				type: 'section',
				layoutIndex: 2,
			});
		});

		const [url] = mockSafeNavigate.mock.calls[0];
		expect(url).toContain('/dashboard/dash-1/panel/new');
		expect(url).toContain('panelKind=timeSeries');
		expect(url).toContain('layoutIndex=2');
		expect(url).toContain('relativeTime=6h');
	});

	it('carries a new section title for the editor to create on save', () => {
		const { result } = renderHook(() => useCreatePanel());
		act(() => {
			result.current.createPanel('timeSeries' as never, {
				type: 'newSection',
				title: 'Errors',
			});
		});

		const [url] = mockSafeNavigate.mock.calls[0];
		expect(url).toContain('newSection=Errors');
	});

	it('carries a custom absolute window and never a stray relativeTime', () => {
		setAppTime({
			selectedTime: 'custom',
			minTime: 1000 * NANO_SECOND_MULTIPLIER,
			maxTime: 2000 * NANO_SECOND_MULTIPLIER,
		});
		const { result } = renderHook(() => useCreatePanel());
		act(() => {
			result.current.createPanel('timeSeries' as never, {
				type: 'section',
				layoutIndex: 2,
			});
		});

		const [url] = mockSafeNavigate.mock.calls[0];
		expect(url).toContain('startTime=1000');
		expect(url).toContain('endTime=2000');
		expect(url).not.toContain('relativeTime');
		expect(url).not.toContain('&&');
	});
});
