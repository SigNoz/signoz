import { act, renderHook } from '@testing-library/react';
import { QueryParams } from 'constants/query';
import type { UrlParts } from 'lib/urlParams/types';
import { readUrl } from 'lib/urlParams/url';
import { mockAppLocation } from 'tests/router-mocks';
import { GlobalReducer } from 'types/reducer/globalTime';

import { useZoomOut } from '../useZoomOut';

const mockDispatch = jest.fn();
const mockSafeNavigate = jest.fn();

interface MockAppState {
	globalTime: Pick<GlobalReducer, 'minTime' | 'maxTime'>;
}

jest.mock('react-redux', () => ({
	useDispatch: (): jest.Mock => mockDispatch,
	useSelector: <T>(selector: (state: MockAppState) => T): T => {
		const mockState: MockAppState = {
			globalTime: {
				minTime: 15 * 60 * 1000 * 1e6, // 15 min in nanoseconds
				maxTime: 30 * 60 * 1000 * 1e6, // 30 min in nanoseconds (mock for getNextZoomOutRange)
			},
		};
		return selector(mockState);
	},
}));

mockAppLocation({ pathname: '/logs-explorer' });

jest.mock('hooks/useSafeNavigate', () => ({
	useSafeNavigate: (): { safeNavigate: typeof mockSafeNavigate } => ({
		safeNavigate: mockSafeNavigate,
	}),
}));

const mockGetNextZoomOutRange = jest.fn();
jest.mock('lib/zoomOutUtils', () => ({
	getNextZoomOutRange: (
		...args: unknown[]
	): ReturnType<typeof mockGetNextZoomOutRange> =>
		mockGetNextZoomOutRange(...args),
}));

const navigatedUrl = (): UrlParts =>
	readUrl(new URL(mockSafeNavigate.mock.calls[0][0], 'http://localhost'));

describe('useZoomOut', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		window.history.replaceState(
			null,
			'',
			`/logs-explorer?startTime=1&endTime=2&relativeTime=15m&activeLogId=a#keep=1`,
		);
	});

	it('should do nothing when isDisabled is true', () => {
		const { result } = renderHook(() => useZoomOut({ isDisabled: true }));

		act(() => {
			result.current();
		});

		expect(mockGetNextZoomOutRange).not.toHaveBeenCalled();
		expect(mockDispatch).not.toHaveBeenCalled();
		expect(mockSafeNavigate).not.toHaveBeenCalled();
	});

	it('should do nothing when getNextZoomOutRange returns null', () => {
		mockGetNextZoomOutRange.mockReturnValue(null);

		const { result } = renderHook(() => useZoomOut());

		act(() => {
			result.current();
		});

		expect(mockGetNextZoomOutRange).toHaveBeenCalled();
		expect(mockDispatch).not.toHaveBeenCalled();
		expect(mockSafeNavigate).not.toHaveBeenCalled();
	});

	it('should dispatch preset and update URL when result has preset', () => {
		mockGetNextZoomOutRange.mockReturnValue({
			range: [1000, 2000],
			preset: '45m',
		});

		const { result } = renderHook(() => useZoomOut());

		act(() => {
			result.current();
		});

		expect(mockDispatch).toHaveBeenCalledWith(expect.any(Function));
		const { query, fragment } = navigatedUrl();
		expect(query.has(QueryParams.startTime)).toBe(false);
		expect(query.has(QueryParams.endTime)).toBe(false);
		expect(query.get(QueryParams.relativeTime)).toBe('45m');
		expect(fragment.get('keep')).toBe('1');
		expect(mockSafeNavigate).toHaveBeenCalledWith(
			expect.stringContaining('/logs-explorer'),
		);
	});

	it('should dispatch custom range and update URL when result has no preset', () => {
		mockGetNextZoomOutRange.mockReturnValue({
			range: [1000000, 2000000],
			preset: null,
		});

		const { result } = renderHook(() => useZoomOut());

		act(() => {
			result.current();
		});

		expect(mockDispatch).toHaveBeenCalledWith(expect.any(Function));
		const { query } = navigatedUrl();
		expect(query.get(QueryParams.startTime)).toBe('1000000');
		expect(query.get(QueryParams.endTime)).toBe('2000000');
		expect(query.has(QueryParams.relativeTime)).toBe(false);
		expect(mockSafeNavigate).toHaveBeenCalledWith(
			expect.stringContaining('/logs-explorer'),
		);
	});

	it('should delete urlParamsToDelete when provided', () => {
		mockGetNextZoomOutRange.mockReturnValue({
			range: [1000, 2000],
			preset: '45m',
		});

		const { result } = renderHook(() =>
			useZoomOut({
				urlParamsToDelete: [QueryParams.activeLogId],
			}),
		);

		act(() => {
			result.current();
		});

		expect(navigatedUrl().query.has(QueryParams.activeLogId)).toBe(false);
	});
});
