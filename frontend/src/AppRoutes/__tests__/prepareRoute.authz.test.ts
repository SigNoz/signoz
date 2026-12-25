import ROUTES from 'constants/routes';
import { fetchIsGranted } from 'lib/authz/hooks/useAuthZ/fetchIsGranted';
import { QueryClient } from '@tanstack/react-query';

import { prepareRoute } from '../prepareRoute';
import { preloadRoute } from '../preloadRoute';

jest.mock('../preloadRoute', () => ({ preloadRoute: jest.fn() }));
jest.mock('lib/authz/hooks/useAuthZ/fetchIsGranted', () => ({
	fetchIsGranted: jest.fn(),
}));

const mockPreloadRoute = jest.mocked(preloadRoute);
const mockFetchIsGranted = jest.mocked(fetchIsGranted);

function startPreparing(path: string): jest.Mock {
	const onReady = jest.fn();
	void prepareRoute(new QueryClient(), path).then(onReady);
	return onReady;
}

async function advance(ms: number): Promise<void> {
	await jest.advanceTimersByTimeAsync(ms);
}

beforeEach(() => {
	jest.useFakeTimers();
	mockPreloadRoute.mockReset().mockResolvedValue(undefined);
	mockFetchIsGranted.mockReset().mockResolvedValue(true);
});

afterEach(() => {
	jest.useRealTimers();
});

it('is ready at once when the page is loaded', async () => {
	const onReady = startPreparing(ROUTES.LOGS);

	await advance(0);

	expect(onReady).toHaveBeenCalledTimes(1);
});

it('waits for the permissions the page checks before it draws', async () => {
	mockFetchIsGranted.mockReturnValue(
		new Promise((resolve) => {
			setTimeout(resolve, 100, true);
		}),
	);
	const onReady = startPreparing(ROUTES.ALL_DASHBOARD);

	await advance(99);
	expect(onReady).not.toHaveBeenCalled();
	await advance(1);

	expect(onReady).toHaveBeenCalledTimes(1);
});

it('stops waiting for a page that downloads slowly', async () => {
	mockPreloadRoute.mockReturnValue(new Promise(() => {}));
	const onReady = startPreparing(ROUTES.LOGS);

	await advance(299);
	expect(onReady).not.toHaveBeenCalled();
	await advance(1);

	expect(onReady).toHaveBeenCalledTimes(1);
});

it('opens a page whose permission check fails', async () => {
	mockFetchIsGranted.mockRejectedValue(new Error('offline'));
	const onReady = startPreparing(ROUTES.ALL_DASHBOARD);

	await advance(0);

	expect(onReady).toHaveBeenCalledTimes(1);
});
