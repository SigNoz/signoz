import {
	type ContextNodeDTO,
	type ContextTargetRefDTO,
	KnownAssistantSurfaceDTO,
	type PageContextDTO,
} from '@signozhq/noz-client';
import { renderHook } from 'tests/test-utils';

import { useAssistantPageStore } from '../../store/useAssistantPageStore';
import {
	selectAssistantRoot,
	snapshotAssistantContext,
	usePageContextStore,
} from '../../store/usePageContextStore';
import type { AssistantPartState } from '../../types';
import { useAssistantContext } from '../useAssistantContext';

const SURFACE = KnownAssistantSurfaceDTO.dashboarddetail;

function snapshot(): PageContextDTO | null {
	return snapshotAssistantContext({
		surface: SURFACE,
		activeViewPath: [],
	});
}

function panelPath(id: string): ContextNodeDTO[] {
	return [{ target: { kind: 'dashboard_panel', resourceId: id } }];
}

function focusedPanels(): (string | null | undefined)[] {
	return (snapshot()?.activePaths ?? [])
		.filter((path) => path.focused)
		.map((path) => path.nodes[0].target.resourceId);
}

function pillRoot(): ContextTargetRefDTO | null {
	return selectAssistantRoot(usePageContextStore.getState());
}

function activeViewPath(): string[] {
	return useAssistantPageStore.getState().activeViewPath;
}

afterEach(() => {
	useAssistantPageStore.setState({
		activeViewPath: [],
		tabOwners: [],
		screen: {},
		liveModeOwner: null,
	});
});

describe('useAssistantContext', () => {
	it('reads the latest state only on Send, and leaves the page on unmount', () => {
		const getter = jest.fn((env: string) => ({
			variableValues: [{ name: 'env', value: env }],
		})) as jest.MockedFunction<(env: string) => AssistantPartState>;
		const { rerender, unmount } = renderHook(
			({ env }) => useAssistantContext({ state: () => getter(env) }),
			{ initialProps: { env: 'prod' } },
		);
		rerender({ env: 'staging' });

		expect(getter).not.toHaveBeenCalled();
		expect(snapshot()?.state?.variableValues).toStrictEqual([
			{ name: 'env', value: 'staging' },
		]);

		unmount();

		expect(snapshot()).toStrictEqual({ surface: SURFACE });
	});

	it('marks its path focused only while `focused` is set', () => {
		renderHook(() => useAssistantContext({ path: () => panelPath('a') }));
		const { rerender, unmount } = renderHook(
			({ focused }: { focused: boolean }) =>
				useAssistantContext({ path: () => panelPath('b'), focused }),
			{ initialProps: { focused: true } },
		);

		expect(focusedPanels()).toStrictEqual(['b']);

		rerender({ focused: false });
		expect(focusedPanels()).toStrictEqual([]);

		rerender({ focused: true });
		unmount();
		expect(focusedPanels()).toStrictEqual([]);
	});

	it('publishes the tab while its owner is mounted, and follows a tab change', () => {
		const { rerender, unmount } = renderHook(
			({ tab }: { tab: string | null }) => useAssistantContext({ tab }),
			{ initialProps: { tab: 'overview' } },
		);
		expect(activeViewPath()).toStrictEqual(['overview']);

		rerender({ tab: 'db_calls' });
		expect(activeViewPath()).toStrictEqual(['db_calls']);

		unmount();
		expect(activeViewPath()).toStrictEqual([]);
	});

	it.each(['history', 'overview'])(
		"never clears the next owner's tab when an old owner on %s leaves",
		(oldTab) => {
			const old = renderHook(() => useAssistantContext({ tab: oldTab }));
			renderHook(() => useAssistantContext({ tab: 'overview' }));

			old.unmount();

			expect(activeViewPath()).toStrictEqual(['overview']);
		},
	);

	it("falls back to the page's tab when a drawer's tab closes", () => {
		renderHook(() => useAssistantContext({ tab: 'overview' }));
		const drawer = renderHook(() => useAssistantContext({ tab: 'logs' }));
		expect(activeViewPath()).toStrictEqual(['logs']);

		drawer.unmount();

		expect(activeViewPath()).toStrictEqual(['overview']);
	});

	it("keeps the page pill's root live as its name loads, and clears it with the root", () => {
		const nameless: ContextTargetRefDTO = { kind: 'dashboard', resourceId: 'd1' };
		const named: ContextTargetRefDTO = { ...nameless, resourceName: 'Prod' };
		const initialProps: { root: ContextTargetRefDTO | null } = { root: nameless };
		const { rerender } = renderHook(({ root }) => useAssistantContext({ root }), {
			initialProps,
		});

		rerender({ root: named });
		expect(pillRoot()).toStrictEqual(named);

		rerender({ root: null });
		expect(pillRoot()).toBeNull();
	});

	it('keeps live mode while its newest owner is mounted', () => {
		const old = renderHook(() => useAssistantContext({ isLiveMode: true }));
		renderHook(() => useAssistantContext({ isLiveMode: true }));

		old.unmount();

		expect(useAssistantPageStore.getState().screen.isLiveMode).toBe(true);
	});
});
