import { renderHook } from 'tests/test-utils';

import { useDeferredMount } from '../useDeferredMount';

describe('useDeferredMount', () => {
	it('renders the placeholder once before the content', () => {
		const renders: boolean[] = [];

		renderHook(() => {
			const isReady = useDeferredMount();
			renders.push(isReady);
		});

		expect(renders[0]).toBe(false);
		expect(renders[renders.length - 1]).toBe(true);
	});
});
