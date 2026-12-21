import type { GetWaterfallV4200 } from 'api/generated/services/sigNoz.schemas';
import { initialQueriesMap } from 'constants/queryBuilder';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { waterfallSpan } from 'tests/fixtures/waterfallSpans';
import { getCurrentLocation } from 'lib/router/navigation';
import { screen } from 'tests/test-utils';

import {
	listResponse,
	listRows,
	mockTraceSummary,
	QUERY_RANGE_URL,
	renderListView,
	WATERFALL_URL,
} from './testUtils';

// globalTime starts with loading:true, which gates the list query. Force just that
// slice's loading to false so the query fires; every other selector is untouched.
jest.mock('react-redux', () => {
	const actual = jest.requireActual('react-redux');
	return {
		...actual,
		useSelector: (selector: (state: unknown) => unknown): unknown => {
			const result = actual.useSelector(selector);
			if (result && typeof result === 'object' && 'loading' in result) {
				return { ...result, loading: false };
			}
			return result;
		},
	};
});

jest.mock('container/OptionsMenu/useOptionsMenu', () => ({
	__esModule: true,
	default: (): unknown => ({
		options: {
			selectColumns: [
				{ name: 'service.name', fieldContext: 'resource' },
				{ name: 'name', fieldContext: 'span' },
			],
		},
		config: { addColumn: { onRemove: jest.fn() } },
	}),
}));

const listedSpan = listRows[0].data;
const OUTSIDE_SPAN_ID = 'aaaaaaaaaaaaaaaa';

const urlSpanId = (): string | null =>
	new URLSearchParams(getCurrentLocation().search).get('spanId');

const drawerRoute = (traceId: string, spanId: string): string =>
	`/traces-explorer?traceId=${traceId}&spanId=${spanId}`;

let events: string[];

const mockList = (): void => {
	server.use(
		rest.post(QUERY_RANGE_URL, async (_req, res, ctx) => {
			await new Promise((resolve) => setTimeout(resolve, 30));
			events.push('list');
			return res(ctx.status(200), ctx.json(listResponse(listRows)));
		}),
	);
};

const mockWaterfall = (status = 200): void => {
	server.use(
		rest.post(WATERFALL_URL, (req, res, ctx) => {
			events.push('waterfall');
			if (status !== 200) {
				return res(ctx.status(status), ctx.json({ status: 'error' }));
			}
			const traceId = String(req.params.traceId);
			const body: GetWaterfallV4200 = {
				status: 'success',
				data: {
					spans: [
						waterfallSpan({ span_id: 'root', trace_id: traceId, has_children: true }),
						waterfallSpan({
							span_id: OUTSIDE_SPAN_ID,
							trace_id: traceId,
							parent_span_id: 'root',
							level: 1,
						}),
					],
					totalSpansCount: 2,
					uncollapsedSpans: [],
					startTimestampMillis: 0,
					endTimestampMillis: 1,
				},
			};
			return res(ctx.status(200), ctx.json(body));
		}),
	);
};

describe('Traces ListView - span drawer opened from the url', () => {
	beforeEach(() => {
		events = [];
		mockList();
		mockTraceSummary({});
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('opens the span the url names from its list row, with ↑/↓', async () => {
		mockWaterfall();
		renderListView(
			initialQueriesMap.traces,
			500,
			drawerRoute(listedSpan.trace_id, listedSpan.span_id),
		);

		await expect(
			screen.findByTestId('span-drawer-nav'),
		).resolves.toBeInTheDocument();
		expect(screen.getByTestId('span-details-trace-id')).toHaveTextContent(
			listedSpan.trace_id,
		);
		expect(urlSpanId()).toBe(listedSpan.span_id);
		expect(events).not.toContain('waterfall');
	});

	it('loads a span the list does not show from the trace, without ↑/↓', async () => {
		mockWaterfall();
		renderListView(
			initialQueriesMap.traces,
			500,
			drawerRoute(listedSpan.trace_id, OUTSIDE_SPAN_ID),
		);

		await expect(
			screen.findByTestId('span-details-trace-id'),
		).resolves.toHaveTextContent(listedSpan.trace_id);
		expect(urlSpanId()).toBe(OUTSIDE_SPAN_ID);
		expect(events.filter((event) => event === 'waterfall')).toHaveLength(1);
		expect(events.indexOf('list')).toBeLessThan(events.indexOf('waterfall'));
		expect(screen.queryByTestId('span-drawer-nav')).not.toBeInTheDocument();
	});

	it('shows a missing trace as not found, without View full trace', async () => {
		mockWaterfall(404);
		renderListView(
			initialQueriesMap.traces,
			500,
			drawerRoute('ffffffffffffffffffffffffffffffff', OUTSIDE_SPAN_ID),
		);

		await expect(
			screen.findByTestId('trace-no-data'),
		).resolves.toBeInTheDocument();
		expect(
			screen.queryByTestId('span-drawer-view-full-trace'),
		).not.toBeInTheDocument();
		expect(screen.queryByTestId('trace-waterfall-error')).not.toBeInTheDocument();
	});

	it('shows a trace that fails to load as an error, keeping View full trace', async () => {
		mockWaterfall(500);
		renderListView(
			initialQueriesMap.traces,
			500,
			drawerRoute(listedSpan.trace_id, OUTSIDE_SPAN_ID),
		);

		await expect(
			screen.findByTestId('trace-waterfall-error'),
		).resolves.toBeInTheDocument();
		expect(screen.queryByTestId('trace-no-data')).not.toBeInTheDocument();
		expect(screen.getByTestId('span-drawer-view-full-trace')).toBeInTheDocument();
	});
});
