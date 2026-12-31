import { AllTheProviders, renderHook } from 'tests/test-utils';

import { useRuleViews } from '../useRuleViews';

describe('useRuleViews', () => {
	it('reports loading while the views query is held', () => {
		const { result } = renderHook(() => useRuleViews({ enabled: false }), {
			wrapper: AllTheProviders,
		});

		expect(result.current.isLoading).toBe(true);
		expect(result.current.views).toStrictEqual([]);
	});
});
