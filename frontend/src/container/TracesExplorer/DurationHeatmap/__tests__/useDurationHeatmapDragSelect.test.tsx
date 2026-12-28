import { QueryParams } from 'constants/query';
import { getCurrentLocation, navigate } from 'lib/router/navigation';
import { UpdateTimeInterval } from 'store/actions';
import { act, AllTheProviders, renderHook } from 'tests/test-utils';

import type { UseDurationHeatmapDragSelectReturn } from '../types';
import { useDurationHeatmapDragSelect } from '../useDurationHeatmapDragSelect';

jest.mock('store/actions', () => ({
	...jest.requireActual('store/actions'),
	UpdateTimeInterval: jest.fn(() => ({ type: 'UPDATE_TIME_INTERVAL' })),
}));

const EXPLORER_ROUTE = '/traces-explorer?relativeTime=30m';

function renderDragSelect(): ReturnType<
	typeof renderHook<UseDurationHeatmapDragSelectReturn, unknown>
> {
	return renderHook(() => useDurationHeatmapDragSelect(), {
		wrapper: ({ children }) => (
			<AllTheProviders initialRoute={EXPLORER_ROUTE}>{children}</AllTheProviders>
		),
	});
}

function searchParams(): URLSearchParams {
	return new URLSearchParams(getCurrentLocation().search);
}

describe('useDurationHeatmapDragSelect', () => {
	afterEach(() => {
		jest.mocked(UpdateTimeInterval).mockClear();
	});

	it('zooms the explorer to the dragged time range', () => {
		const { result } = renderDragSelect();

		act(() => {
			result.current.onDragSelect(600_000.4, 720_000.9);
		});

		expect(jest.mocked(UpdateTimeInterval)).toHaveBeenCalledWith(
			'custom',
			[600_000, 720_000],
		);
		expect(getCurrentLocation().pathname).toBe('/traces-explorer');
		expect(searchParams().get(QueryParams.startTime)).toBe(String(600_000 * 1e6));
		expect(searchParams().get(QueryParams.endTime)).toBe(String(720_000 * 1e6));
		expect(searchParams().get(QueryParams.relativeTime)).toBeNull();
	});

	it('keeps the same handler when the url changes', () => {
		const { result } = renderDragSelect();
		const { onDragSelect } = result.current;

		act(() => {
			navigate('/traces-explorer?relativeTime=30m&spanId=abc');
		});

		expect(result.current.onDragSelect).toBe(onDragSelect);
	});

	it('keeps the time range when the drag spans no time', () => {
		const { result } = renderDragSelect();

		act(() => {
			result.current.onDragSelect(600_000.2, 600_000.8);
		});

		expect(jest.mocked(UpdateTimeInterval)).not.toHaveBeenCalled();
		expect(searchParams().get(QueryParams.relativeTime)).toBe('30m');
		expect(searchParams().get(QueryParams.startTime)).toBeNull();
	});
});
