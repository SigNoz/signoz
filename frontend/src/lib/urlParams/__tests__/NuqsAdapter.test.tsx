import { getCurrentLocation, navigate } from 'lib/router/navigation';
import { useAppLocation } from 'lib/router/useAppLocation';
import { useFragmentState } from 'lib/urlParams/useFragmentState';
import { parseAsInteger, useQueryState, type UseQueryStateReturn } from 'nuqs';
import {
	act,
	AllTheProviders,
	renderHook,
	type RenderHookResult,
	waitFor,
} from 'tests/test-utils';

type NumberParam = UseQueryStateReturn<number, undefined>;

interface HookResult {
	search: string;
	page: NumberParam;
	size: NumberParam;
	fragmentPage: NumberParam;
}

function renderParams(
	initialRoute: string,
): RenderHookResult<HookResult, unknown> {
	return renderHook(
		() => ({
			search: useAppLocation().search,
			page: useQueryState('page', parseAsInteger),
			size: useQueryState('size', parseAsInteger),
			fragmentPage: useFragmentState('page', parseAsInteger),
		}),
		{
			wrapper: ({ children }) => (
				<AllTheProviders initialRoute={initialRoute}>{children}</AllTheProviders>
			),
		},
	);
}

const currentUrl = (): string => {
	const { pathname, search, hash } = getCurrentLocation();
	return `${pathname}${search}${hash}`;
};

describe('NuqsAdapter', () => {
	it('moves the router location with a nuqs write', async () => {
		const { result } = renderParams('/logs?page=1');

		act(() => void result.current.page[1](2));

		await waitFor(() => expect(result.current.search).toBe('?page=2'));
		expect(window.location.search).toBe('?page=2');
	});

	it('keeps the navigation state', async () => {
		const { result } = renderParams('/logs');
		act(() => navigate('/logs?page=1', { state: { from: 'home' } }));

		act(() => void result.current.page[1](2));

		await waitFor(() => expect(currentUrl()).toBe('/logs?page=2'));
		expect(getCurrentLocation().state).toStrictEqual({ from: 'home' });
	});

	it('writes query and fragment params set together', async () => {
		const { result } = renderParams('/logs?page=1');

		act(() => {
			void result.current.page[1](2);
			void result.current.fragmentPage[1](3);
		});

		await waitFor(() => expect(currentUrl()).toBe('/logs?page=2#page=3'));
		expect(result.current.page[0]).toBe(2);
		expect(result.current.fragmentPage[0]).toBe(3);
	});

	it('follows a navigation that only changes the fragment', async () => {
		const { result } = renderParams('/logs?page=1#page=2');

		act(() => navigate('/logs?page=1#page=5'));

		await waitFor(() => expect(result.current.fragmentPage[0]).toBe(5));
		expect(result.current.page[0]).toBe(1);
	});

	it('keeps an anchor when it writes the query', async () => {
		const { result } = renderParams('/logs?page=1#section');

		act(() => void result.current.page[1](2));

		await waitFor(() => expect(currentUrl()).toBe('/logs?page=2#section'));
	});

	it('keeps a queued write when a navigation changes another param', async () => {
		const { result } = renderParams('/logs?page=1');

		act(() => {
			void result.current.page[1](2);
			navigate('/logs?page=1&size=50');
		});

		await waitFor(() => expect(currentUrl()).toBe('/logs?page=2&size=50'));
		expect(result.current.page[0]).toBe(2);
		expect(result.current.size[0]).toBe(50);
	});

	it('drops a queued write when the page changes', async () => {
		const { result } = renderParams('/logs?page=1');

		act(() => {
			void result.current.page[1](7);
			navigate('/traces?page=9');
		});
		// Past nuqs's 50 ms throttle, so a write still queued would have landed.
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 80));
		});

		expect(currentUrl()).toBe('/traces?page=9');
		expect(result.current.page[0]).toBe(9);
	});

	it('goes back over a pushed write', async () => {
		const { result } = renderParams('/logs?page=1');
		act(() => void result.current.page[1](2, { history: 'push' }));
		await waitFor(() => expect(currentUrl()).toBe('/logs?page=2'));

		act(() => window.history.back());

		await waitFor(() => expect(result.current.page[0]).toBe(1));
		expect(currentUrl()).toBe('/logs?page=1');
	});
});
