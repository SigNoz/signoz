import {
	type ContextTargetRefDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import { getCurrentLocation, navigate } from 'lib/router/navigation';
import {
	act,
	AllTheProviders,
	renderHook,
	type RenderHookResult,
} from 'tests/test-utils';

import { registerAssistantContext } from '../../pageContext/store/usePageContextStore';
import type { AssistantContextGetter } from '../../pageContext/types';
import { usePageContext } from '../usePageContext';

const SURFACE = KnownAssistantSurfaceDTO.dashboarddetail;
const cleanups: (() => void)[] = [];

function register(id: string, getter: AssistantContextGetter): () => void {
	const cleanup = registerAssistantContext(id, getter);
	cleanups.push(cleanup);
	return cleanup;
}

function renderPageContext(): RenderHookResult<
	ReturnType<typeof usePageContext>,
	unknown
> {
	return renderHook(() => usePageContext(), {
		wrapper: ({ children }): JSX.Element => (
			<AllTheProviders initialRoute="/dashboard/d1">{children}</AllTheProviders>
		),
	});
}

afterEach(() => {
	cleanups.splice(0).forEach((cleanup) => cleanup());
});

describe('usePageContext', () => {
	it('re-reads the root when an owner registers, and its name on refresh', () => {
		const dashboard: ContextTargetRefDTO = {
			kind: 'dashboard',
			resourceId: 'd1',
		};
		const { result } = renderPageContext();
		expect(result.current.page).toStrictEqual({ surface: SURFACE, root: null });

		act(() => {
			register('dashboard', () => ({ root: { ...dashboard } }));
		});
		expect(result.current.page?.root).toStrictEqual({
			kind: 'dashboard',
			resourceId: 'd1',
		});

		dashboard.resourceName = 'Prod overview';
		act(() => result.current.refresh());
		expect(result.current.page?.root).toStrictEqual({
			kind: 'dashboard',
			resourceId: 'd1',
			resourceName: 'Prod overview',
		});
	});

	it('re-reads the root after a route change, from an owner that stays mounted', () => {
		register('dashboard', () => ({
			root: {
				kind: 'dashboard',
				resourceId: getCurrentLocation().pathname.split('/').pop(),
			},
		}));
		const { result } = renderPageContext();

		act(() => navigate('/dashboard/d2'));

		expect(result.current.page?.root?.resourceId).toBe('d2');
	});

	it('keeps a dismissed page out across time changes, and sends the next root', () => {
		const leave = register('dashboard', () => ({
			root: { kind: 'dashboard', resourceId: 'd1' },
		}));
		const { result } = renderPageContext();

		act(() => result.current.dismiss());
		act(() => navigate('/dashboard/d1?relativeTime=1h'));
		expect(result.current.page).toBeNull();
		expect(result.current.snapshotPage()).toBeNull();

		act(() => {
			leave();
			register('dashboard', () => ({
				root: { kind: 'dashboard', resourceId: 'd2' },
			}));
		});
		expect(result.current.page?.root?.resourceId).toBe('d2');
		expect(result.current.snapshotPage()).toStrictEqual({
			surface: SURFACE,
			root: { kind: 'dashboard', resourceId: 'd2' },
		});
	});
});
