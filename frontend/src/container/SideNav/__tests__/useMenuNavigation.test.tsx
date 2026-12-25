import { prepareRoute } from 'AppRoutes/prepareRoute';
import ROUTES from 'constants/routes';
import { navigate, subscribe } from 'lib/router/navigation';
import { useAppPathname } from 'lib/router/useAppPathname';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TestRouter } from 'tests/router';

import { useMenuNavigation } from '../useMenuNavigation';

jest.mock('AppRoutes/prepareRoute', () => ({ prepareRoute: jest.fn() }));

const mockPrepareRoute = jest.mocked(prepareRoute);

type Navigation = ReturnType<typeof useMenuNavigation> & { pathname: string };

function renderNavigation(): { current: Navigation } {
	const queryClient = new QueryClient();
	const { result } = renderHook(
		() => {
			const pathname = useAppPathname();
			return { pathname, ...useMenuNavigation(pathname) };
		},
		{
			wrapper: ({ children }) => (
				<TestRouter initialRoute={ROUTES.HOME}>
					<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
				</TestRouter>
			),
		},
	);
	return result;
}

let frames: (() => void)[] = [];

async function paint(): Promise<void> {
	frames.forEach((frame) => frame());
	jest.runAllTimers();
	await Promise.resolve();
}

beforeEach(() => {
	jest.useFakeTimers();
	frames = [];
	mockPrepareRoute.mockResolvedValue(undefined);
	jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
		frames.push(() => callback(0));
		return frames.length;
	});
});

afterEach(() => {
	jest.restoreAllMocks();
	jest.useRealTimers();
});

it('highlights the item while the old page is still open', () => {
	const result = renderNavigation();

	act(() => result.current.openMenuItem(ROUTES.LOGS, ROUTES.LOGS));

	expect(result.current.activeMenuKey).toBe(ROUTES.LOGS);
	expect(result.current.pathname).toBe(ROUTES.HOME);
});

it('opens the page after the highlight has painted', async () => {
	const result = renderNavigation();
	act(() => result.current.openMenuItem(ROUTES.LOGS, ROUTES.LOGS));

	await act(paint);

	expect(result.current.pathname).toBe(ROUTES.LOGS);
	expect(result.current.activeMenuKey).toBe(ROUTES.LOGS);
});

it('opens only the last page when the user clicks twice in a row', async () => {
	const result = renderNavigation();
	const visited: string[] = [];
	const unsubscribe = subscribe(({ location }) =>
		visited.push(location.pathname),
	);

	act(() => {
		result.current.openMenuItem(ROUTES.LOGS, ROUTES.LOGS);
		result.current.openMenuItem(ROUTES.APPLICATION, ROUTES.APPLICATION);
	});
	await act(paint);
	unsubscribe();

	expect(visited).toStrictEqual([ROUTES.APPLICATION]);
});

it('keeps the old page until the new one is ready', async () => {
	let finish = (): void => {};
	mockPrepareRoute.mockReturnValue(
		new Promise((resolve) => {
			finish = resolve;
		}),
	);
	const result = renderNavigation();
	act(() => result.current.openMenuItem(ROUTES.LOGS, ROUTES.LOGS));
	await act(paint);
	expect(result.current.pathname).toBe(ROUTES.HOME);

	await act(async () => finish());

	expect(result.current.pathname).toBe(ROUTES.LOGS);
});

it('drops the click when the user leaves another way first', async () => {
	const result = renderNavigation();
	act(() => result.current.openMenuItem(ROUTES.LOGS, ROUTES.LOGS));
	act(() => navigate(ROUTES.ALL_DASHBOARD));

	await act(paint);

	expect(result.current.pathname).toBe(ROUTES.ALL_DASHBOARD);
	expect(result.current.activeMenuKey).toBe(ROUTES.ALL_DASHBOARD);
});
