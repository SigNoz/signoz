import { ReactNode } from 'react';
import {
	QueryRangeV5200,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { initialQueriesMap } from 'constants/queryBuilder';
import { rest, server } from 'mocks-server/server';
import store from 'store';
import { type HeldResponse, holdResponse } from 'tests/holdResponse';
import {
	act,
	AllTheProviders,
	queryClient,
	renderHook,
	waitFor,
} from 'tests/test-utils';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import type { QueryRangeRequestV5 } from 'types/api/v5/queryRange';

import type { UseDurationHeatmapReturn } from '../types';
import { useDurationHeatmap } from '../useDurationHeatmap';

const QUERY_RANGE_URL = '*/api/v5/query_range';

const BUCKETS = [1_000_000, 2_000_000];

const NEXT_BUCKETS = [4_000_000, 8_000_000];

function heatmapResponse(buckets: number[]): QueryRangeV5200 {
	return {
		status: 'success',
		data: {
			type: Querybuildertypesv5RequestTypeDTO.heatmap,
			data: {
				results: [
					{
						queryName: 'A',
						aggregations: [
							{
								index: 0,
								meta: { buckets },
								series: [
									{
										labels: [],
										values: [{ timestamp: 1_700_000_000_000, values: [3, 1, 0] }],
									},
								],
							},
						],
					},
				],
			},
			meta: {
				rowsScanned: 0,
				bytesScanned: 0,
				durationMs: 0,
				stepIntervals: { A: 120 },
			},
		},
	};
}

const HEATMAP_RESPONSE = heatmapResponse(BUCKETS);

const [TRACES_QUERY_DATA] = initialQueriesMap.traces.builder.queryData;

const TWO_QUERIES: Query = {
	...initialQueriesMap.traces,
	builder: {
		...initialQueriesMap.traces.builder,
		queryData: [
			{ ...TRACES_QUERY_DATA, queryName: 'A', expression: 'A' },
			{ ...TRACES_QUERY_DATA, queryName: 'B', expression: 'B' },
		],
	},
};

const FILTERED_QUERY: Query = {
	...initialQueriesMap.traces,
	id: 'filtered-query',
	builder: {
		...initialQueriesMap.traces.builder,
		queryData: [
			{
				...TRACES_QUERY_DATA,
				filter: { expression: "service.name = 'frontendproxy'" },
			},
		],
	},
};

interface RenderArgs {
	stagedQuery?: Query | null;
	isTimeRangeLoading?: boolean;
	rangeSeconds?: number;
	/** Moves the window forward, as an auto-refresh tick does. */
	shiftSeconds?: number;
}

type RenderDurationHeatmapResult = ReturnType<
	typeof renderHook<UseDurationHeatmapReturn, unknown>
> & { rerenderWith: (next: RenderArgs) => void };

function renderDurationHeatmap(
	initialArgs: RenderArgs = {},
): RenderDurationHeatmapResult {
	let args = initialArgs;
	const view = renderHook(() => useDurationHeatmap(), {
		wrapper: function Wrapper({ children }: { children: ReactNode }) {
			const {
				stagedQuery = initialQueriesMap.traces,
				isTimeRangeLoading = false,
				rangeSeconds,
				shiftSeconds = 0,
			} = args;
			const { globalTime } = store.getState();
			const maxTime = globalTime.maxTime + shiftSeconds * 1e9;
			const minTime =
				rangeSeconds === undefined
					? globalTime.minTime + shiftSeconds * 1e9
					: maxTime - rangeSeconds * 1e9;
			return (
				<AllTheProviders
					queryBuilderOverrides={{ stagedQuery, isEnabledQuery: true }}
					reduxState={{
						globalTime: {
							...globalTime,
							minTime,
							maxTime,
							loading: isTimeRangeLoading,
						},
					}}
				>
					{children}
				</AllTheProviders>
			);
		},
	});
	return {
		...view,
		rerenderWith: (next: RenderArgs): void => {
			args = { ...args, ...next };
			view.rerender();
		},
	};
}

describe('useDurationHeatmap', () => {
	let requestCount = 0;
	let refetch: HeldResponse;

	beforeEach(() => {
		requestCount = 0;
		refetch = holdResponse();
		server.use(
			rest.post(QUERY_RANGE_URL, async (_req, res, ctx) => {
				requestCount += 1;
				const isRefetch = requestCount > 1;
				if (isRefetch) {
					await refetch.held;
				}
				return res(
					ctx.status(200),
					ctx.json(heatmapResponse(isRefetch ? NEXT_BUCKETS : BUCKETS)),
				);
			}),
		);
	});

	afterEach(() => {
		refetch.release();
		jest.restoreAllMocks();
	});

	it('draws the grid with the step the server used', async () => {
		const { result } = renderDurationHeatmap();

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.buckets).toStrictEqual(BUCKETS);
		expect(result.current.step).toBe(120);
		expect(result.current.series[0].points[0].counts).toStrictEqual([3, 1, 0]);
	});

	it('fetches the window in redux, as the list does', async () => {
		const { minTime, maxTime } = store.getState().globalTime;
		const requests: QueryRangeRequestV5[] = [];
		server.use(
			rest.post(QUERY_RANGE_URL, async (req, res, ctx) => {
				requests.push(await req.json<QueryRangeRequestV5>());
				return res(ctx.status(200), ctx.json(HEATMAP_RESPONSE));
			}),
		);
		jest
			.spyOn(Date, 'now')
			.mockReturnValue(Math.floor(maxTime / 1e6) + 60 * 60 * 1000);

		renderDurationHeatmap();

		await waitFor(() => expect(requests).toHaveLength(1));
		expect({ start: requests[0].start, end: requests[0].end }).toStrictEqual({
			start: Math.floor(minTime / 1e9) * 1000,
			end: Math.floor(maxTime / 1e9) * 1000,
		});
	});

	it('picks the column width from the time range', async () => {
		const requests: QueryRangeRequestV5[] = [];
		server.use(
			rest.post(QUERY_RANGE_URL, async (req, res, ctx) => {
				requests.push(await req.json<QueryRangeRequestV5>());
				return res(ctx.status(200), ctx.json(HEATMAP_RESPONSE));
			}),
		);

		renderDurationHeatmap({ rangeSeconds: 6 * 60 * 60 });

		await waitFor(() => expect(requests).toHaveLength(1));
		expect(requests[0].compositeQuery.queries[0]).toMatchObject({
			spec: { stepInterval: 180 },
		});
	});

	it('waits for the time range before it fetches', async () => {
		const { result } = renderDurationHeatmap({ isTimeRangeLoading: true });

		await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

		expect(requestCount).toBe(0);
		expect(result.current.isLoading).toBe(true);
	});

	it('is loading until a query is staged', async () => {
		const { result } = renderDurationHeatmap({ stagedQuery: null });

		await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

		expect(requestCount).toBe(0);
		expect(result.current.isLoading).toBe(true);
	});

	it('keeps the grid while it refetches', async () => {
		const { result } = renderDurationHeatmap();
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		act(() => {
			void queryClient.refetchQueries();
		});

		await waitFor(() => expect(requestCount).toBe(2));
		expect(result.current.isLoading).toBe(false);
		expect(result.current.buckets).toStrictEqual(BUCKETS);
	});

	it('keeps the grid while the window moves', async () => {
		const { result, rerenderWith } = renderDurationHeatmap();
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		rerenderWith({ shiftSeconds: 10 });

		await waitFor(() => expect(requestCount).toBe(2));
		expect(result.current.isLoading).toBe(false);
		expect(result.current.buckets).toStrictEqual(BUCKETS);

		refetch.release();
		await waitFor(() =>
			expect(result.current.buckets).toStrictEqual(NEXT_BUCKETS),
		);
	});

	it('shows the loader, not the old grid, when the range length changes', async () => {
		const { result, rerenderWith } = renderDurationHeatmap();
		await waitFor(() => expect(result.current.buckets).toStrictEqual(BUCKETS));

		rerenderWith({ rangeSeconds: 60 });

		await waitFor(() => expect(requestCount).toBe(2));
		expect(result.current.isLoading).toBe(true);
		expect(result.current.buckets).toStrictEqual([]);

		refetch.release();
		await waitFor(() =>
			expect(result.current.buckets).toStrictEqual(NEXT_BUCKETS),
		);
	});

	it('shows the loader, not the old grid, when a new query runs', async () => {
		const { result, rerenderWith } = renderDurationHeatmap();
		await waitFor(() => expect(result.current.buckets).toStrictEqual(BUCKETS));

		rerenderWith({ stagedQuery: FILTERED_QUERY });

		await waitFor(() => expect(requestCount).toBe(2));
		expect(result.current.isLoading).toBe(true);
		expect(result.current.buckets).toStrictEqual([]);

		refetch.release();
		await waitFor(() =>
			expect(result.current.buckets).toStrictEqual(NEXT_BUCKETS),
		);
	});

	it('drops the grid when a second query is enabled', async () => {
		const { result, rerenderWith } = renderDurationHeatmap();
		await waitFor(() => expect(result.current.buckets).toStrictEqual(BUCKETS));

		rerenderWith({ stagedQuery: TWO_QUERIES });

		expect(result.current.buckets).toStrictEqual([]);
		expect(result.current.series).toStrictEqual([]);
		expect(result.current.isLoading).toBe(false);
	});
});
