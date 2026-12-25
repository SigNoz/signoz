import { act, renderHook } from 'tests/test-utils';

import { useHoverIntent } from '../useHoverIntent';

describe('useHoverIntent', () => {
	beforeEach(() => {
		jest.useFakeTimers();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('fires once the pointer rests', () => {
		const onIntent = jest.fn();
		const { result } = renderHook(() => useHoverIntent(onIntent));

		act(() => result.current.onHoverStart());
		expect(onIntent).not.toHaveBeenCalled();
		act(() => jest.runAllTimers());

		expect(onIntent).toHaveBeenCalledTimes(1);
	});

	it('does not fire when the pointer only passes over', () => {
		const onIntent = jest.fn();
		const { result } = renderHook(() => useHoverIntent(onIntent));

		act(() => {
			result.current.onHoverStart();
			result.current.onHoverEnd();
			jest.runAllTimers();
		});

		expect(onIntent).not.toHaveBeenCalled();
	});

	it('does not fire after unmount', () => {
		const onIntent = jest.fn();
		const { result, unmount } = renderHook(() => useHoverIntent(onIntent));

		act(() => result.current.onHoverStart());
		unmount();
		jest.runAllTimers();

		expect(onIntent).not.toHaveBeenCalled();
	});
});
