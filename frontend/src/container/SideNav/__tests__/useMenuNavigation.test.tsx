import ROUTES from 'constants/routes';
import { navigate, subscribe } from 'lib/router/navigation';
import { useAppPathname } from 'lib/router/useAppPathname';
import { act, renderHook } from '@testing-library/react';
import { TestRouter } from 'tests/router';

import { useMenuNavigation } from '../useMenuNavigation';

type Navigation = ReturnType<typeof useMenuNavigation> & { pathname: string };

function renderNavigation(): { current: Navigation } {
	const { result } = renderHook(
		() => {
			const pathname = useAppPathname();
			return { pathname, ...useMenuNavigation(pathname) };
		},
		{
			wrapper: ({ children }) => (
				<TestRouter initialRoute={ROUTES.HOME}>{children}</TestRouter>
			),
		},
	);
	return result;
}

let frames: (() => void)[] = [];

function paint(): void {
	frames.forEach((frame) => frame());
	jest.runAllTimers();
}

beforeEach(() => {
	jest.useFakeTimers();
	frames = [];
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

it('opens the page after the highlight has painted', () => {
	const result = renderNavigation();
	act(() => result.current.openMenuItem(ROUTES.LOGS, ROUTES.LOGS));

	act(paint);

	expect(result.current.pathname).toBe(ROUTES.LOGS);
	expect(result.current.activeMenuKey).toBe(ROUTES.LOGS);
});

it('opens only the last page when the user clicks twice in a row', () => {
	const result = renderNavigation();
	const visited: string[] = [];
	const unsubscribe = subscribe(({ location }) =>
		visited.push(location.pathname),
	);

	act(() => {
		result.current.openMenuItem(ROUTES.LOGS, ROUTES.LOGS);
		result.current.openMenuItem(ROUTES.APPLICATION, ROUTES.APPLICATION);
	});
	act(paint);
	unsubscribe();

	expect(visited).toStrictEqual([ROUTES.APPLICATION]);
});

it('drops the click when the user leaves another way first', () => {
	const result = renderNavigation();
	act(() => result.current.openMenuItem(ROUTES.LOGS, ROUTES.LOGS));
	act(() => navigate(ROUTES.ALL_DASHBOARD));

	act(paint);

	expect(result.current.pathname).toBe(ROUTES.ALL_DASHBOARD);
	expect(result.current.activeMenuKey).toBe(ROUTES.ALL_DASHBOARD);
});
