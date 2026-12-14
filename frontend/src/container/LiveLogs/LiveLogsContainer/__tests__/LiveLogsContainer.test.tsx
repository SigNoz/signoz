import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import { initialQueriesMap } from 'constants/queryBuilder';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { useEventSource } from 'providers/EventSource';
import { render } from 'tests/test-utils';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import LiveLogsContainer from '..';
import { mockEventSource } from './liveLogsTestUtils';

jest.mock('providers/EventSource', () => ({
	useEventSource: jest.fn(),
}));

const CHECKOUT = "service.name = 'checkout'";
const [logsQueryData] = initialQueriesMap.logs.builder.queryData;
const checkoutQuery: Query = {
	...initialQueriesMap.logs,
	builder: {
		...initialQueriesMap.logs.builder,
		queryData: [{ ...logsQueryData, filter: { expression: CHECKOUT } }],
	},
};

function liveFilter(): unknown {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.loglive,
		activeViewPath: [],
	})?.state?.dataViews?.[0]?.filter;
}

function renderLive(): void {
	render(<LiveLogsContainer />, undefined, {
		queryBuilderOverrides: {
			currentQuery: checkoutQuery,
			stagedQuery: checkoutQuery,
		},
	});
}

describe('LiveLogsContainer', () => {
	it('adds the live list to the assistant page with the stream filter and the paused stream', () => {
		jest
			.mocked(useEventSource)
			.mockReturnValue(
				mockEventSource({ isPlaying: false, streamFilter: CHECKOUT }),
			);

		renderLive();

		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.loglive,
				activeViewPath: [],
			})?.state,
		).toMatchObject({
			stream: 'paused',
			dataViews: [{ key: 'live_log_list', filter: { expression: CHECKOUT } }],
		});
	});

	it('sends no filter while the stream runs unfiltered, whatever the builder holds', () => {
		jest
			.mocked(useEventSource)
			.mockReturnValue(mockEventSource({ isPlaying: true, streamFilter: '' }));

		renderLive();

		expect(liveFilter()).toBeUndefined();
	});
});
