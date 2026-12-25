import ROUTES from 'constants/routes';
import { prefetchAlertRulesList } from 'container/ListAlertRules/prefetchAlertRulesList';
import { fetchIsGranted } from 'lib/authz/hooks/useAuthZ/fetchIsGranted';
import { RuleListChecks } from 'lib/authz/hooks/useAuthZ/permissions/rule.permissions';
import { act, AllTheProviders, renderHook } from 'tests/test-utils';

import { preloadRoute } from '../preloadRoute';
import { usePrefetchRoute } from '../usePrefetchRoute';

jest.mock('../preloadRoute', () => ({ preloadRoute: jest.fn() }));
jest.mock('container/ListAlertRules/prefetchAlertRulesList', () => ({
	prefetchAlertRulesList: jest.fn(),
}));
jest.mock('lib/authz/hooks/useAuthZ/fetchIsGranted', () => ({
	fetchIsGranted: jest.fn(),
}));

const mockFetchIsGranted = jest.mocked(fetchIsGranted);

describe('usePrefetchRoute', () => {
	beforeEach(() => {
		jest.useFakeTimers();
		mockFetchIsGranted.mockReset().mockResolvedValue(true);
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('checks permissions as the pointer enters and requests the data once it rests', async () => {
		const { result } = renderHook(() => usePrefetchRoute(ROUTES.LIST_ALL_ALERT), {
			wrapper: AllTheProviders,
		});

		act(() => result.current.onHoverStart());
		expect(mockFetchIsGranted.mock.calls[0][1]).toBe(RuleListChecks);
		expect(prefetchAlertRulesList).not.toHaveBeenCalled();

		await act(async () => {
			jest.advanceTimersByTime(80);
		});
		expect(prefetchAlertRulesList).toHaveBeenCalledTimes(1);
		expect(preloadRoute).toHaveBeenCalledWith(ROUTES.LIST_ALL_ALERT);
	});
});
