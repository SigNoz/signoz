import { act, AllTheProviders, renderHook } from 'tests/test-utils';

import { preloadRoute } from '../preloadRoute';
import { usePreloadNextRoute } from '../usePreloadNextRoute';
import { usePreloadRoutes } from '../usePreloadRoutes';

jest.mock('../preloadRoute', () => ({ preloadRoute: jest.fn() }));

const mockPreloadRoute = jest.mocked(preloadRoute);
let idleCallbacks: IdleRequestCallback[] = [];

async function becomeIdle(): Promise<void> {
	const callbacks = idleCallbacks;
	idleCallbacks = [];
	await act(async () => {
		callbacks.forEach((callback) =>
			callback({ didTimeout: false, timeRemaining: () => 50 }),
		);
	});
}

beforeEach(() => {
	idleCallbacks = [];
	mockPreloadRoute.mockReset().mockResolvedValue(undefined);
	window.requestIdleCallback = (callback): number =>
		idleCallbacks.push(callback);
	window.cancelIdleCallback = (): void => {
		idleCallbacks = [];
	};
});

describe('usePreloadRoutes', () => {
	it('loads one page per idle period, in order', async () => {
		renderHook(() => usePreloadRoutes(['/logs', '/traces']), {
			wrapper: AllTheProviders,
		});
		expect(mockPreloadRoute).not.toHaveBeenCalled();

		await becomeIdle();
		expect(mockPreloadRoute.mock.calls).toStrictEqual([['/logs']]);

		await becomeIdle();
		expect(mockPreloadRoute.mock.calls).toStrictEqual([['/logs'], ['/traces']]);
	});

	it('schedules no further page once unmounted during a download', async () => {
		let finishDownload = (): void => {};
		mockPreloadRoute.mockReturnValue(
			new Promise((resolve) => {
				finishDownload = resolve;
			}),
		);
		const { unmount } = renderHook(() => usePreloadRoutes(['/logs', '/traces']), {
			wrapper: AllTheProviders,
		});
		await becomeIdle();

		unmount();
		finishDownload();
		await becomeIdle();
		await becomeIdle();

		expect(mockPreloadRoute.mock.calls).toStrictEqual([['/logs']]);
	});
});

describe('usePreloadNextRoute', () => {
	it('loads the page a list opens once idle', async () => {
		renderHook(() => usePreloadNextRoute(), {
			wrapper: ({ children }) =>
				AllTheProviders({ children, initialRoute: '/services' }),
		});

		await becomeIdle();

		expect(mockPreloadRoute).toHaveBeenCalledWith('/services/:servicename');
	});
});
