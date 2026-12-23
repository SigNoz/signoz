import { renderHook } from 'tests/test-utils';

import { useStableCallback } from '../useStableCallback';

describe('useStableCallback', () => {
	it('keeps one identity and calls the latest callback', () => {
		const { result, rerender } = renderHook(
			({ value }: { value: number }) => useStableCallback(() => value),
			{ initialProps: { value: 1 } },
		);
		const first = result.current;

		rerender({ value: 2 });

		expect(result.current).toBe(first);
		expect(first()).toBe(2);
	});

	it('returns undefined when there is no callback', () => {
		const { result } = renderHook(() => useStableCallback(undefined));

		expect(result.current).toBeUndefined();
	});
});
