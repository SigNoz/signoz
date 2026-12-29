import type { ReactNode } from 'react';
import {
	KnownAssistantSurfaceDTO,
	type PageContextDTO,
} from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { useAssistantPageStore } from 'container/AIAssistant/pageContext/store/useAssistantPageStore';
import { navigate } from 'lib/router/navigation';
import { act, AllTheProviders, renderHook } from 'tests/test-utils';

import { useTraceDetailsAssistantContext } from '../useTraceDetailsAssistantContext';

const TRACE = { kind: 'trace', resourceId: 'abc123' };

function renderTraceContext(search = ''): void {
	renderHook(() => useTraceDetailsAssistantContext(), {
		wrapper: ({ children }: { children: ReactNode }): JSX.Element => (
			<AllTheProviders
				initialRoute={`/trace/abc123${search}`}
				routePath={ROUTES.TRACE_DETAIL}
			>
				{children}
			</AllTheProviders>
		),
	});
}

function tracePage(): PageContextDTO | null {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.tracedetail,
		activeViewPath: [],
	});
}

function focusedSpan(spanId: string): PageContextDTO['activePaths'] {
	return [
		{
			focused: true,
			nodes: [{ target: { kind: 'span', resourceId: spanId } }],
		},
	];
}

describe('useTraceDetailsAssistantContext', () => {
	it('sends only the trace, on the overview tab, when the URL names neither', () => {
		renderTraceContext();

		expect(tracePage()?.root).toStrictEqual(TRACE);
		expect(tracePage()).not.toHaveProperty('activePaths');
		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'overview',
		]);
	});

	it('keeps the trace as root and focuses the selected span on the thread tab', () => {
		renderTraceContext('?tab=thread&spanId=span-a');

		expect(tracePage()?.root).toStrictEqual(TRACE);
		expect(tracePage()?.activePaths).toStrictEqual(focusedSpan('span-a'));
		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'thread',
		]);
	});

	it('follows the selection as it switches spans and clears', () => {
		renderTraceContext('?spanId=span-a');

		act(() => navigate({ search: '?spanId=span-b' }, { replace: true }));
		expect(tracePage()?.activePaths).toStrictEqual(focusedSpan('span-b'));

		act(() => navigate({ search: '' }, { replace: true }));
		expect(tracePage()?.root).toStrictEqual(TRACE);
		expect(tracePage()).not.toHaveProperty('activePaths');
	});
});
