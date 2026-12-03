import {
	type ContextNodeDTO,
	KnownAssistantSurfaceDTO,
	type PageContextDTO,
} from '@signozhq/noz-client';
import { renderHook } from 'tests/test-utils';

import { snapshotAssistantContext } from '../../store/usePageContextStore';
import type { AssistantContextPart } from '../../types';
import { useAssistantState } from '../useAssistantState';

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

describe('useAssistantState', () => {
	it('reads the latest getter only on Send, and leaves the page on unmount', () => {
		const getter = jest.fn((env: string) => ({
			state: { variableValues: [{ name: 'env', value: env }] },
		})) as jest.MockedFunction<(env: string) => AssistantContextPart>;
		const { rerender, unmount } = renderHook(
			({ env }) => useAssistantState(() => getter(env)),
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
		renderHook(() => useAssistantState(() => ({ path: panelPath('a') })));
		const { rerender, unmount } = renderHook(
			({ focused }: { focused: boolean }) =>
				useAssistantState(() => ({ path: panelPath('b') }), { focused }),
			{ initialProps: { focused: true } },
		);

		expect(focusedPanels()).toStrictEqual(['b']);

		rerender({ focused: false });
		expect(focusedPanels()).toStrictEqual([]);

		rerender({ focused: true });
		unmount();
		expect(focusedPanels()).toStrictEqual([]);
	});
});
