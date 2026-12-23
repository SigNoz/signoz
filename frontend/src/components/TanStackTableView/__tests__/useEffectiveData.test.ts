import { renderHook } from '@testing-library/react';

import { useEffectiveData } from '../useEffectiveData';

const ROWS = [{ id: 'a' }, { id: 'b' }];

describe('useEffectiveData', () => {
	it('keeps the previous rows while loading and drops them once empty', () => {
		const { result, rerender } = renderHook(
			(props: { data: unknown[]; isLoading: boolean }) => useEffectiveData(props),
			{ initialProps: { data: ROWS, isLoading: false } },
		);

		rerender({ data: [], isLoading: true });
		expect(result.current).toStrictEqual(ROWS);

		rerender({ data: [], isLoading: false });
		expect(result.current).toStrictEqual([]);
	});

	it('returns skeleton rows for a first load', () => {
		const { result } = renderHook(() =>
			useEffectiveData({ data: [], isLoading: true, skeletonRowCount: 2 }),
		);

		expect(result.current).toStrictEqual([
			{ id: 'skeleton-0' },
			{ id: 'skeleton-1' },
		]);
	});
});
