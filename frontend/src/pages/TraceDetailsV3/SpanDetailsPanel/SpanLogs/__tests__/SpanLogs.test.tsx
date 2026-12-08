import { ENVIRONMENT } from 'constants/env';
import ROUTES from 'constants/routes';
import { getEmptyLogsListConfig } from 'container/LogsExplorerList/utils';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';
import { ILog } from 'types/api/logs/log';
import {
	LogBuilderQuery,
	QueryRangePayloadV5,
	RawRow,
} from 'types/api/v5/queryRange';

import SpanLogs from '../SpanLogs';
import { useSpanContextLogs } from '../useSpanContextLogs';

// Mock external dependencies
jest.mock('hooks/queryBuilder/useQueryBuilder', () => ({
	useQueryBuilder: (): any => ({
		updateAllQueriesOperators: jest.fn().mockReturnValue({
			builder: {
				queryData: [
					{
						dataSource: 'logs',
						queryName: 'A',
						aggregateOperator: 'noop',
						filter: { expression: "trace_id = 'test-trace-id'" },
						expression: 'A',
						disabled: false,
						orderBy: [{ columnName: 'timestamp', order: 'desc' }],
						groupBy: [],
						limit: null,
						having: [],
					},
				],
				queryFormulas: [],
			},
			queryType: 'builder',
		}),
	}),
}));

// Mock window.open
const mockWindowOpen = jest.fn();
Object.defineProperty(window, 'open', {
	writable: true,
	value: mockWindowOpen,
});

// Mock Virtuoso to avoid complex virtualization
jest.mock('react-virtuoso', () => ({
	Virtuoso: jest.fn(({ data, itemContent }: any) => (
		<div data-testid="virtuoso">
			{data?.map((item: any, index: number) => (
				<div key={item.id || index} data-testid={`log-item-${item.id}`}>
					{itemContent(index, item)}
				</div>
			))}
		</div>
	)),
}));

// Mock RawLogView component
jest.mock(
	'components/Logs/RawLogView',
	() =>
		function MockRawLogView({
			data,
			onLogClick,
			isHighlighted,
			helpTooltip,
		}: any): JSX.Element {
			return (
				<button
					type="button"
					data-testid={`raw-log-${data.id}`}
					className={isHighlighted ? 'log-highlighted' : 'log-context'}
					title={helpTooltip}
					onClick={(e): void => onLogClick?.(data, e)}
				>
					<div>{data.body}</div>
					<div>{data.timestamp}</div>
				</button>
			);
		},
);

// Mock PreferenceContextProvider
jest.mock('providers/preferences/context/PreferenceContextProvider', () => ({
	PreferenceContextProvider: ({ children }: any): JSX.Element => (
		<div>{children}</div>
	),
}));

// Mock OverlayScrollbar (default export — needs __esModule for the interop
// unwrap, otherwise the default import resolves to the module object).
jest.mock('components/OverlayScrollbar/OverlayScrollbar', () => ({
	__esModule: true,
	default: ({ children }: any): JSX.Element => (
		<div data-testid="overlay-scrollbar">{children}</div>
	),
}));

// Mock LogsLoading component
jest.mock('container/LogsLoading/LogsLoading', () => ({
	LogsLoading: function MockLogsLoading(): JSX.Element {
		return <div data-testid="logs-loading">Loading logs...</div>;
	},
}));

// Mock LogsError component
jest.mock(
	'container/LogsError/LogsError',
	() =>
		function MockLogsError(): JSX.Element {
			return <div data-testid="logs-error">Error loading logs</div>;
		},
);

// Don't mock EmptyLogsSearch - test the actual component behavior

const TEST_TRACE_ID = 'test-trace-id';
const TEST_SPAN_ID = 'test-span-id';

const sampleLog = {
	id: 'log-1',
	body: 'sample log body',
	timestamp: '1640995200000',
	spanID: TEST_SPAN_ID,
} as unknown as ILog;

const defaultProps = {
	traceId: TEST_TRACE_ID,
	spanId: TEST_SPAN_ID,
	timeRange: {
		startTime: 1640995200000,
		endTime: 1640995260000,
	},
	logs: [],
	isLoading: false,
	isError: false,
	isFetching: false,
	isLogSpanRelated: jest.fn().mockReturnValue(false),
	handleExplorerPageRedirect: jest.fn(),
};

function SpanLogsWithQueries(): JSX.Element {
	const result = useSpanContextLogs({ ...defaultProps, checkTraceLogs: false });
	return <SpanLogs {...defaultProps} {...result} />;
}

function serveLogs(select: (query: LogBuilderQuery) => RawRow[]): void {
	server.use(
		rest.post(
			`${ENVIRONMENT.baseURL}/api/v5/query_range`,
			async (req, res, ctx) => {
				const payload = await req.json<QueryRangePayloadV5>();
				const rows = select(
					payload.compositeQuery.queries[0].spec as LogBuilderQuery,
				);
				return res(
					ctx.json({
						data: { type: 'raw', data: { results: [{ queryName: 'A', rows }] } },
					}),
				);
			},
		),
	);
}

function row(
	id: string,
	fraction: string,
	spanId: string,
	body: string,
): RawRow {
	return {
		timestamp: `2022-01-01T00:00:00.${fraction}Z`,
		data: { id, span_id: spanId, body },
	};
}

describe('SpanLogs', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockWindowOpen.mockClear();
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('renders six distinct logs and highlights only the two sub-millisecond span logs', async () => {
		const rows = [
			row('a', '100000000', 'root', 'span.input'),
			row('b', '200000001', TEST_SPAN_ID, 'span.input'),
			row('c', '200000002', TEST_SPAN_ID, 'span.output'),
			row('d', '200000003', 'sibling', 'span.input'),
			row('e', '200000004', 'sibling', 'span.output'),
			row('f', '300000000', 'root', 'span.output'),
		];
		const queries: LogBuilderQuery[] = [];
		serveLogs((query) => {
			queries.push(query);
			const boundary = /id ([<>]) '([^']+)'/.exec(query.filter?.expression ?? '');
			if (!boundary) {
				return rows.filter((log) => log.data.span_id === TEST_SPAN_ID).reverse();
			}
			const [, operator, id] = boundary;
			return operator === '<'
				? rows.filter((log) => log.data.id < id).reverse()
				: rows.filter((log) => log.data.id > id);
		});

		render(<SpanLogsWithQueries />);
		await screen.findByTestId('raw-log-a');
		await screen.findByTestId('raw-log-f');
		expect(
			screen.getAllByTestId(/^raw-log-/).map((log) => log.dataset.testid),
		).toStrictEqual(['f', 'e', 'd', 'c', 'b', 'a'].map((id) => `raw-log-${id}`));
		for (const { data } of rows) {
			expect(screen.getByTestId(`raw-log-${data.id}`)).toHaveClass(
				data.span_id === TEST_SPAN_ID ? 'log-highlighted' : 'log-context',
			);
		}
		const traceFilter = `trace_id = '${TEST_TRACE_ID}' AND `;
		expect(
			new Set(queries.map((query) => query.filter?.expression)),
		).toStrictEqual(
			new Set(
				[`id < 'b'`, `id > 'c'`, `span_id = '${TEST_SPAN_ID}'`].map(
					(filter) => traceFilter + filter,
				),
			),
		);
		for (const query of queries) {
			const direction = query.filter?.expression.includes('id >') ? 'asc' : 'desc';
			expect(query.order).toStrictEqual([
				{ key: { name: 'timestamp' }, direction },
				{ key: { name: 'id' }, direction },
			]);
		}
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		await user.click(screen.getByTestId('raw-log-b'));
		expect(mockWindowOpen).toHaveBeenLastCalledWith(
			expect.stringContaining(TEST_SPAN_ID),
			'_blank',
		);
		await user.click(screen.getByTestId('raw-log-d'));
		expect(mockWindowOpen).toHaveBeenLastCalledWith(
			expect.stringContaining('sibling'),
			'_blank',
		);
	});

	it('keeps distinct IDs at the same nanosecond and prefers the span copy of overlapping rows', async () => {
		const first = row('b', '200000001', TEST_SPAN_ID, 'same body');
		const second = row('c', '200000001', TEST_SPAN_ID, 'same body');
		const contextCopy = row('b', '200000001', TEST_SPAN_ID, 'context copy');
		const later = row('d', '200000002', 'sibling', 'later');
		serveLogs((query) => {
			if (query.filter?.expression.includes('span_id')) {
				return [second, first];
			}
			return query.filter?.expression.includes('id >')
				? [contextCopy, later]
				: [contextCopy];
		});
		render(<SpanLogsWithQueries />);
		await screen.findByTestId('raw-log-d');
		expect(screen.getAllByTestId(/^raw-log-/)).toHaveLength(3);
		expect(screen.getByTestId('raw-log-b')).toHaveTextContent('same body');
		expect(screen.getByTestId('raw-log-c')).toHaveTextContent('same body');
	});

	it('should show simple empty state when emptyStateConfig is not provided', () => {
		render(<SpanLogs {...defaultProps} />);

		// Should show simple empty state (no emptyStateConfig provided)
		expect(
			screen.getByText(
				'No logs found for selected span. View logs for the current trace.',
			),
		).toBeInTheDocument();
		expect(
			screen.getByRole('button', {
				name: /view logs/i,
			}),
		).toBeInTheDocument();

		// Should NOT show enhanced empty state
		expect(screen.queryByTestId('empty-logs-search')).not.toBeInTheDocument();
		expect(screen.queryByTestId('documentation-links')).not.toBeInTheDocument();
	});

	it('should show enhanced empty state when entire trace has no logs', () => {
		render(
			<SpanLogs
				{...defaultProps}
				emptyStateConfig={getEmptyLogsListConfig(jest.fn())}
			/>,
		);

		// Should show enhanced empty state with custom message
		expect(screen.getByText('No logs found for this trace.')).toBeInTheDocument();
		expect(screen.getByText('This could be because :')).toBeInTheDocument();

		// Should show description list
		expect(
			screen.getByText('Logs are not linked to Traces.'),
		).toBeInTheDocument();
		expect(
			screen.getByText('Logs are not being sent to SigNoz.'),
		).toBeInTheDocument();
		expect(
			screen.getByText('No logs are associated with this particular trace/span.'),
		).toBeInTheDocument();

		// Should show documentation links
		expect(screen.getByText('RESOURCES')).toBeInTheDocument();
		expect(screen.getByText('Sending logs to SigNoz')).toBeInTheDocument();
		expect(screen.getByText('Correlate traces and logs')).toBeInTheDocument();

		// Should NOT show simple empty state
		expect(
			screen.queryByText('No logs found for selected span.'),
		).not.toBeInTheDocument();
	});

	it('should call handleExplorerPageRedirect when Log Explorer button is clicked', async () => {
		const user = userEvent.setup();
		const mockHandleExplorerPageRedirect = jest.fn();

		render(
			<SpanLogs
				{...defaultProps}
				handleExplorerPageRedirect={mockHandleExplorerPageRedirect}
			/>,
		);

		const logExplorerButton = screen.getByRole('button', {
			name: /view logs/i,
		});
		await user.click(logExplorerButton);

		expect(mockHandleExplorerPageRedirect).toHaveBeenCalledTimes(1);
	});

	it('opens a new tab to Logs Explorer with the trace_id + span_id query when a log row is clicked', async () => {
		const user = userEvent.setup();

		render(<SpanLogs {...defaultProps} logs={[sampleLog]} />);

		await user.click(screen.getByTestId(`raw-log-${sampleLog.id}`));

		expect(mockWindowOpen).toHaveBeenCalledTimes(1);
		const [url, target] = mockWindowOpen.mock.calls[0];
		// Opens Logs Explorer in a new tab, filtered to this trace/span, and
		// deep-links to the clicked log.
		expect(url).toContain(ROUTES.LOGS_EXPLORER);
		expect(url).toContain(TEST_TRACE_ID);
		expect(url).toContain(TEST_SPAN_ID);
		expect(url).toContain(sampleLog.id); // activeLogId
		expect(target).toBe('_blank');
	});
});
