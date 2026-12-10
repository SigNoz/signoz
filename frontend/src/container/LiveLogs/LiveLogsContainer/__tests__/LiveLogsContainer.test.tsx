import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import { initialQueriesMap } from 'constants/queryBuilder';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { useEventSource } from 'providers/EventSource';
import { render } from 'tests/test-utils';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import LiveLogsContainer from '..';

jest.mock('providers/EventSource', () => ({
	useEventSource: jest.fn(),
}));

jest.mock('container/LiveLogs/LiveLogsList', () => ({
	__esModule: true,
	default: (): JSX.Element => <div>Live logs</div>,
}));

jest.mock('container/LiveLogs/LiveLogsListChart', () => ({
	__esModule: true,
	default: (): JSX.Element => <div>Frequency chart</div>,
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

describe('LiveLogsContainer', () => {
	it('adds the live list to the assistant page with the builder filter and the paused stream', () => {
		jest.mocked(useEventSource).mockReturnValue({
			eventSourceInstance: null,
			isConnectionOpen: false,
			isConnectionLoading: false,
			isConnectionError: false,
			initialLoading: false,
			reconnectDueToError: false,
			handleStartOpenConnection: jest.fn(),
			handleCloseConnection: jest.fn(),
			handleSetInitialLoading: jest.fn(),
		});

		render(<LiveLogsContainer />, undefined, {
			queryBuilderOverrides: {
				currentQuery: checkoutQuery,
				stagedQuery: checkoutQuery,
			},
		});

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
});
