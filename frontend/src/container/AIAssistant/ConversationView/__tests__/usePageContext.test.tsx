import {
	type ContextTargetRefDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import { useAppLocation } from 'lib/router/useAppLocation';
import { navigate } from 'lib/router/navigation';
import {
	act,
	AllTheProviders,
	renderHook,
	type RenderHookResult,
} from 'tests/test-utils';

import { useAssistantContext } from '../../pageContext/hooks/useAssistantContext';
import { usePageContext } from '../usePageContext';

const SURFACE = KnownAssistantSurfaceDTO.dashboarddetail;

interface OwnerProps {
	root: ContextTargetRefDTO | null;
}

function renderPageContext(
	initialProps: OwnerProps,
): RenderHookResult<ReturnType<typeof usePageContext>, OwnerProps> {
	return renderHook(
		({ root }: OwnerProps) => {
			useAssistantContext({ root });
			return usePageContext();
		},
		{
			initialProps,
			wrapper: ({ children }): JSX.Element => (
				<AllTheProviders initialRoute="/dashboard/d1">{children}</AllTheProviders>
			),
		},
	);
}

describe('usePageContext', () => {
	it('shows the root once an owner adds it, and its name once that loads', () => {
		const { result, rerender } = renderPageContext({ root: null });
		expect(result.current.page).toStrictEqual({ surface: SURFACE, root: null });

		rerender({ root: { kind: 'dashboard', resourceId: 'd1' } });
		expect(result.current.page?.root).toStrictEqual({
			kind: 'dashboard',
			resourceId: 'd1',
		});

		rerender({
			root: { kind: 'dashboard', resourceId: 'd1', resourceName: 'Prod overview' },
		});
		expect(result.current.page?.root).toStrictEqual({
			kind: 'dashboard',
			resourceId: 'd1',
			resourceName: 'Prod overview',
		});
	});

	it('follows the route from an owner that stays mounted', () => {
		const { result } = renderHook(
			() => {
				const resourceId = useAppLocation().pathname.split('/').pop() ?? '';
				useAssistantContext({ root: { kind: 'dashboard', resourceId } });
				return usePageContext();
			},
			{
				wrapper: ({ children }): JSX.Element => (
					<AllTheProviders initialRoute="/dashboard/d1">{children}</AllTheProviders>
				),
			},
		);

		act(() => navigate('/dashboard/d2'));

		expect(result.current.page?.root?.resourceId).toBe('d2');
	});

	it('keeps a dismissed page out across time changes, and sends the next root', () => {
		const { result, rerender } = renderPageContext({
			root: { kind: 'dashboard', resourceId: 'd1' },
		});

		act(() => result.current.dismiss());
		act(() => navigate('/dashboard/d1?relativeTime=1h'));
		expect(result.current.page).toBeNull();
		expect(result.current.snapshotPage()).toBeNull();

		rerender({ root: { kind: 'dashboard', resourceId: 'd2' } });
		expect(result.current.page?.root?.resourceId).toBe('d2');
		expect(result.current.snapshotPage()).toStrictEqual({
			surface: SURFACE,
			root: { kind: 'dashboard', resourceId: 'd2' },
		});
	});
});
