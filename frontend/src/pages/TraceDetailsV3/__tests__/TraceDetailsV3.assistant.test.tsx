import type { ReactNode } from 'react';
import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { useAssistantPageStore } from 'container/AIAssistant/pageContext/store/useAssistantPageStore';
import { render } from 'tests/test-utils';

import TraceDetailsV3 from '..';

jest.mock('../TraceDetailsWrapper/TraceDetailsWrapper', () => ({
	__esModule: true,
	default: ({ children }: { children: ReactNode }): ReactNode => children,
}));
jest.mock('../TraceDetailsHeader/TraceDetailsHeader', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('../TraceDetailsOverview/TraceDetailsOverview', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('../TraceDetailsThread/TraceDetailsThread', () => ({
	__esModule: true,
	default: (): null => null,
}));

function renderTrace(search: string): void {
	render(<TraceDetailsV3 />, undefined, {
		initialRoute: `/trace/abc123${search}`,
		routePath: ROUTES.TRACE_DETAIL,
	});
}

describe('TraceDetailsV3 assistant context', () => {
	it('sends the trace as root and the open tab', () => {
		renderTrace('?tab=thread');

		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.tracedetail,
				activeViewPath: [],
			})?.root,
		).toStrictEqual({ kind: 'trace', resourceId: 'abc123' });
		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'thread',
		]);
	});

	it('sends overview when no tab is in the URL', () => {
		renderTrace('');

		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'overview',
		]);
	});
});
