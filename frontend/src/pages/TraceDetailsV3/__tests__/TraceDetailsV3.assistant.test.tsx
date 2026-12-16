import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { render } from 'tests/test-utils';

import TraceDetailsV3 from '..';

// jest can't load the layout worker's `import.meta.url`.
jest.mock('../TraceFlamegraph/hooks/useVisualLayoutWorker', () => ({
	useVisualLayoutWorker: (): unknown => ({
		layout: { totalVisualRows: 0, visualRows: [] },
		isComputing: false,
		error: null,
	}),
}));

describe('TraceDetailsV3', () => {
	it('adds the trace to the assistant page', () => {
		render(<TraceDetailsV3 />, undefined, {
			initialRoute: '/trace/abc123?tab=thread',
			routePath: ROUTES.TRACE_DETAIL,
		});

		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.tracedetail,
				activeViewPath: [],
			})?.root,
		).toStrictEqual({ kind: 'trace', resourceId: 'abc123' });
	});
});
