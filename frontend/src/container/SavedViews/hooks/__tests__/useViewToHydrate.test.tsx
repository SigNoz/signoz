import { ReactNode } from 'react';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { mockSavedViewsApi } from 'container/SavedViews/__tests__/savedViewsApiMock';
import { AllTheProviders, renderHook, waitFor } from 'tests/test-utils';

import { useViewToHydrate } from '../useViewToHydrate';

const ROUTE = `${ROUTES.LOGS_EXPLORER}?${QueryParams.viewKey}="view-1"`;

function Wrapper({ children }: { children: ReactNode }): JSX.Element {
	return <AllTheProviders initialRoute={ROUTE}>{children}</AllTheProviders>;
}

describe('useViewToHydrate', () => {
	// Waiting again would bring the loader back and remount the content, forever.
	it('does not wait again on a view that already failed to load', async () => {
		mockSavedViewsApi([]);
		const first = renderHook(() => useViewToHydrate(), { wrapper: Wrapper });
		await waitFor(() => expect(first.result.current.isHydrating).toBe(false));

		const states: boolean[] = [];
		renderHook(() => states.push(useViewToHydrate().isHydrating), {
			wrapper: Wrapper,
		});

		expect(states).not.toContain(true);
	});
});
