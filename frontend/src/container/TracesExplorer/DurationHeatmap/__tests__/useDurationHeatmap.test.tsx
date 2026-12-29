import { ReactNode } from 'react';
import {
	QueryRangeV5200,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { initialQueriesMap } from 'constants/queryBuilder';
import { rest, server } from 'mocks-server/server';
import store from 'store';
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

const HEATMAP_RESPONSE: QueryRangeV5200 = {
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
							meta: { buckets: BUCKETS },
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

function renderDurationHeatmap({
	stagedQuery = initialQueriesMap.traces,
	isTimeRangeLoading = false,
	rangeSeconds,
}: {
	stagedQuery?: Query | null;
	isTimeRangeLoading?: boolean;
	rangeSeconds?: number;
} = {}): ReturnType<typeof renderHook<UseDurationHeatmapReturn, unknown>> {
	const { globalTime } = store.getState();
	const minTime =
		rangeSeconds === undefined
			? globalTime.minTime
			: globalTime.maxTime - rangeSeconds * 1e9;
	return renderHook(() => useDurationHeatmap(), {
		wrapper: function Wrapper({ children }: { children: ReactNode }) {
			return (
				<AllTheProviders
					queryBuilderOverrides={{ stagedQuery, isEnabledQuery: true }}
					reduxState={{
						globalTime: { ...globalTime, minTime, loading: isTimeRangeLoading },
					}}
				>
					{children}
				</AllTheProviders>
			);
		},
	});
}

describe('useDurationHeatmap', () => {
	let requestCount: number;

	beforeEach(() => {
		requestCount = 0;
		server.use(
			rest.post(QUERY_RANGE_URL, (_req, res, ctx) => {
				requestCount += 1;
				return res(
					ctx.delay(requestCount > 1 ? 100 : 0),
					ctx.status(200),
					ctx.json(HEATMAP_RESPONSE),
				);
			}),
		);
	});

	afterEach(() => {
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
});
