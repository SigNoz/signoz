import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { renderHook } from 'tests/test-utils';

import { useTableParams } from '../useTableParams';

const openTable = (calculatedPageSize?: number): number => {
	const { result, unmount } = renderHook(
		() =>
			useTableParams(undefined, {
				limit: 10,
				storageKey: 'hosts',
				calculatedPageSize,
			}),
		{ wrapper: NuqsTestingAdapter },
	);
	const { limit } = result.current;
	unmount();
	return limit;
};

describe('useTableParams fitted page size', () => {
	afterEach(() => {
		localStorage.clear();
	});

	it('opens on the size that fitted last time, before the container is measured', () => {
		expect(openTable()).toBe(10);
		expect(openTable(23)).toBe(23);

		expect(openTable()).toBe(23);
	});
});
