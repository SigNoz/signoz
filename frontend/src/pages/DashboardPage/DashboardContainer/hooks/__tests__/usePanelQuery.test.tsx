// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { act, renderHook } from '@testing-library/react';
import {
	type DashboardtypesPanelDTO,
	Querybuildertypesv5RequestTypeDTO,
	type QueryRangeV5200,
} from 'api/generated/services/sigNoz.schemas';
import type { PanelQueryCapabilities } from 'pages/DashboardPage/DashboardContainer/Panels/types/panelCapabilities';
import {
	DASHBOARD_CACHE_TIME,
	DASHBOARD_CACHE_TIME_ON_REFRESH_ENABLED,
} from 'constants/queryCacheTime';

import type { QueryRunner } from '../../store/slices/editContextSlice';
import { useDashboardStore } from '../../store/useDashboardStore';
import { usePanelQuery } from '../usePanelQuery';
import { useGetQueryRangeV5 } from '../useGetQueryRangeV5';

jest.mock('react-redux', () => ({
	useSelector: jest.fn(),
}));

// usePanelQuery reads the query client only to cancel in-flight fetches; the
// fetch hook itself is mocked, so a stub client is enough.
jest.mock('react-query', () => ({
	useQueryClient: (): { cancelQueries: jest.Mock } => ({
		cancelQueries: jest.fn(),
	}),
}));

jest.mock('../useGetQueryRangeV5', () => ({
	useGetQueryRangeV5: jest.fn(),
}));

const mockUseSelector = useSelector as unknown as jest.Mock;
const mockUseGetQueryRangeV5 = useGetQueryRangeV5 as unknown as jest.Mock;

// ---- helpers ---------------------------------------------------------------

// Test fixtures are cast at the outer boundary; the perses-generated panel and
// query plugin unions are too verbose to construct field-typed inline.

function panelWith(
	panelKind: string,
	querySpec: Record<string, unknown>,
): DashboardtypesPanelDTO {
	return {
		kind: 'Panel',
		spec: {
			plugin: { kind: panelKind, spec: {} },
			queries: [
				{
					kind: 'TimeSeriesQuery',
					spec: {
						plugin: { kind: 'signoz/BuilderQuery', spec: querySpec },
					},
				},
			],
		},
	} as unknown as DashboardtypesPanelDTO;
}

// The capability blocks TimeSeries and List declare. Passed in rather than resolved from
// the registry: the hook takes them as input, and importing the registry here would pull
// every panel renderer (and the app's API client) into this suite.
const TIME_SERIES_CAPABILITIES: PanelQueryCapabilities = {
	requestType: Querybuildertypesv5RequestTypeDTO.time_series,
	formatTableResultForUI: false,
	bucketedStepInterval: false,
	orderTiebreaker: false,
	serverPaginated: false,
};
const LIST_PANEL_CAPABILITIES: PanelQueryCapabilities = {
	...TIME_SERIES_CAPABILITIES,
	requestType: Querybuildertypesv5RequestTypeDTO.raw,
	orderTiebreaker: true,
	serverPaginated: true,
};

function builderPanel(): DashboardtypesPanelDTO {
	return panelWith('signoz/TimeSeriesPanel', {
		name: 'A',
		signal: 'logs',
		filter: { expression: '' },
	});
}

function emptyPanel(): DashboardtypesPanelDTO {
	return {
		kind: 'Panel',
		spec: {
			plugin: { kind: 'signoz/TimeSeriesPanel', spec: {} },
			queries: [],
		},
	} as unknown as DashboardtypesPanelDTO;
}

// Nanoseconds, as redux globalTime stores them. 1e15 ns = 1e9 ms.
const DEFAULT_GLOBAL_TIME = {
	selectedTime: 'GLOBAL_TIME',
	minTime: 1_000_000_000_000_000,
	maxTime: 2_000_000_000_000_000,
	isAutoRefreshDisabled: false,
};

beforeEach(() => {
	jest.clearAllMocks();
	mockUseSelector.mockImplementation((selector: unknown) => {
		// usePanelQuery passes a selector `(state) => state.globalTime`.
		return (
			selector as (state: { globalTime: typeof DEFAULT_GLOBAL_TIME }) => unknown
		)({ globalTime: DEFAULT_GLOBAL_TIME });
	});
	mockUseGetQueryRangeV5.mockReturnValue({
		data: undefined,
		isLoading: false,
		isFetching: false,
		error: null,
	});
});

// ---- tests -----------------------------------------------------------------

describe('usePanelQuery', () => {
	it('builds the generated V5 request DTO directly from panel.spec.queries', () => {
		renderHook(() =>
			usePanelQuery({
				panel: builderPanel(),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
			}),
		);
		const [{ requestPayload }] = mockUseGetQueryRangeV5.mock.calls[0];
		expect(requestPayload.schemaVersion).toBe('v1');
		expect(requestPayload.compositeQuery.queries).toStrictEqual([
			{
				type: 'builder_query',
				spec: { name: 'A', signal: 'logs', filter: { expression: '' } },
			},
		]);
	});

	it('converts redux nanosecond time to epoch ms on the request', () => {
		renderHook(() =>
			usePanelQuery({
				panel: builderPanel(),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
			}),
		);
		const [{ requestPayload }] = mockUseGetQueryRangeV5.mock.calls[0];
		expect(requestPayload.start).toBe(1_000_000_000);
		expect(requestPayload.end).toBe(2_000_000_000);
	});

	// Which requestType each kind declares is asserted in
	// Panels/__tests__/capabilities.test.ts; here it only has to reach the request.
	it('sends the requestType from the declared query capabilities', () => {
		renderHook(() =>
			usePanelQuery({
				panel: panelWith('signoz/ListPanel', { name: 'A', signal: 'logs' }),
				panelId: 'p1',
				queryCapabilities: LIST_PANEL_CAPABILITIES,
			}),
		);
		const [{ requestPayload }] = mockUseGetQueryRangeV5.mock.calls[0];
		expect(requestPayload.requestType).toBe('raw');
	});

	it('exposes the raw V5 response, request payload, and legend map on data', () => {
		const v5Response = { status: 'success', data: { type: 'time_series' } };
		mockUseGetQueryRangeV5.mockReturnValue({
			data: v5Response,
			isLoading: false,
			isFetching: false,
			error: null,
		});

		const { result } = renderHook(() =>
			usePanelQuery({
				panel: builderPanel(),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
			}),
		);

		expect(result.current.data.response).toBe(v5Response);
		expect(result.current.data.legendMap).toStrictEqual({ A: '' });
		expect(result.current.data.requestPayload?.schemaVersion).toBe('v1');
	});

	it('exposes an undefined response before data arrives', () => {
		const { result } = renderHook(() =>
			usePanelQuery({
				panel: builderPanel(),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
			}),
		);
		expect(result.current.data.response).toBeUndefined();
	});

	it('exposes error from the fetch hook', () => {
		mockUseGetQueryRangeV5.mockReturnValue({
			data: undefined,
			isLoading: false,
			isFetching: false,
			error: new Error('boom'),
		});
		const { result } = renderHook(() =>
			usePanelQuery({
				panel: builderPanel(),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
			}),
		);
		expect(result.current.error?.message).toBe('boom');
	});

	it('exposes isLoading (first fetch) and isFetching (any fetch) as distinct flags', () => {
		// A background refetch (data present elsewhere) is in flight: isFetching is
		// true but isLoading stays false so the panel keeps showing its data.
		mockUseGetQueryRangeV5.mockReturnValue({
			data: undefined,
			isLoading: false,
			isFetching: true,
			error: null,
		});
		const { result } = renderHook(() =>
			usePanelQuery({
				panel: builderPanel(),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
			}),
		);
		expect(result.current.isLoading).toBe(false);
		expect(result.current.isFetching).toBe(true);
	});

	it('reports isLoading on the first fetch (no cached data yet)', () => {
		mockUseGetQueryRangeV5.mockReturnValue({
			data: undefined,
			isLoading: true,
			isFetching: true,
			error: null,
		});
		const { result } = renderHook(() =>
			usePanelQuery({
				panel: builderPanel(),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
			}),
		);
		expect(result.current.isLoading).toBe(true);
	});

	it('coerces a missing/undefined error to null', () => {
		mockUseGetQueryRangeV5.mockReturnValue({
			data: undefined,
			isLoading: false,
			isFetching: false,
			error: undefined,
		});
		const { result } = renderHook(() =>
			usePanelQuery({
				panel: builderPanel(),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
			}),
		);
		expect(result.current.error).toBeNull();
	});

	it('passes enabled=false to the fetch hook when the caller disables it', () => {
		renderHook(() =>
			usePanelQuery({
				panel: builderPanel(),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
				enabled: false,
			}),
		);
		const [{ enabled }] = mockUseGetQueryRangeV5.mock.calls[0];
		expect(enabled).toBe(false);
	});

	it('auto-disables the fetch when the panel has no queries (even with enabled=true)', () => {
		renderHook(() =>
			usePanelQuery({
				panel: emptyPanel(),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
				enabled: true,
			}),
		);
		const [{ enabled }] = mockUseGetQueryRangeV5.mock.calls[0];
		expect(enabled).toBe(false);
	});

	it('auto-disables the fetch when every metrics query is missing a metric name', () => {
		renderHook(() =>
			usePanelQuery({
				panel: panelWith('signoz/TimeSeriesPanel', {
					name: 'A',
					signal: 'metrics',
					aggregations: [{}],
				}),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
			}),
		);
		const [{ enabled }] = mockUseGetQueryRangeV5.mock.calls[0];
		expect(enabled).toBe(false);
	});

	it('composes a react-query cache key that includes panelId, time range, kind, and queries', () => {
		const panel = builderPanel();
		renderHook(() =>
			usePanelQuery({
				panel,
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
			}),
		);
		const [{ queryKey }] = mockUseGetQueryRangeV5.mock.calls[0];
		expect(queryKey).toStrictEqual(
			expect.arrayContaining([
				'p1',
				DEFAULT_GLOBAL_TIME.minTime,
				DEFAULT_GLOBAL_TIME.maxTime,
				DEFAULT_GLOBAL_TIME.selectedTime,
				'signoz/TimeSeriesPanel',
				panel.spec?.queries,
			]),
		);
	});

	it('uses the time override (not redux) for the request window and cache key', () => {
		const panel = builderPanel();
		renderHook(() =>
			usePanelQuery({
				panel,
				queryCapabilities: TIME_SERIES_CAPABILITIES,
				panelId: 'p1',
				time: { startMs: 1_700_000_000_000, endMs: 1_700_000_600_000 },
			}),
		);
		const [{ requestPayload, queryKey }] = mockUseGetQueryRangeV5.mock.calls[0];
		// Window comes from the override, not the redux nanosecond time.
		expect(requestPayload.start).toBe(1_700_000_000_000);
		expect(requestPayload.end).toBe(1_700_000_600_000);
		// Cache key keys off the override so the preview refetches independently
		// of the dashboard and never collides with its redux-keyed entry.
		expect(queryKey).toStrictEqual(
			expect.arrayContaining([
				'p1',
				'override-1700000000000-1700000600000',
				'signoz/TimeSeriesPanel',
				panel.spec?.queries,
			]),
		);
		expect(queryKey).not.toContain(DEFAULT_GLOBAL_TIME.minTime);
	});

	it('floors fractional override ms — V1 time helpers emit floats but start/end are int64', () => {
		renderHook(() =>
			usePanelQuery({
				panel: builderPanel(),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
				time: { startMs: 1_700_000_000_000.546, endMs: 1_700_000_600_000.999 },
			}),
		);
		const [{ requestPayload, queryKey }] = mockUseGetQueryRangeV5.mock.calls[0];
		expect(requestPayload.start).toBe(1_700_000_000_000);
		expect(requestPayload.end).toBe(1_700_000_600_000);
		// The cache key carries the floored values so it matches the request.
		expect(queryKey).toStrictEqual(
			expect.arrayContaining(['override-1700000000000-1700000600000']),
		);
	});

	describe('list pagination', () => {
		const listPanel = (
			querySpec: Record<string, unknown>,
		): DashboardtypesPanelDTO =>
			panelWith('signoz/ListPanel', { name: 'A', signal: 'logs', ...querySpec });

		it('exposes server paging at the default page size when the query has no limit', () => {
			const { result } = renderHook(() =>
				usePanelQuery({
					panel: listPanel({}),
					panelId: 'p1',
					queryCapabilities: LIST_PANEL_CAPABILITIES,
				}),
			);
			expect(result.current.pagination).toBeDefined();
			expect(result.current.pagination?.pageSize).toBe(25);
			expect(result.current.pagination?.pageSizeOptions).toStrictEqual([
				10, 25, 50, 100, 200,
			]);
		});

		it('disables the server pager when the query has an explicit limit (V1 parity)', () => {
			const { result } = renderHook(() =>
				usePanelQuery({
					panel: listPanel({ limit: 100 }),
					panelId: 'p1',
					queryCapabilities: LIST_PANEL_CAPABILITIES,
				}),
			);
			expect(result.current.pagination).toBeUndefined();
		});

		it('keeps previous data while paging so the table/pager stay mounted on page change', () => {
			renderHook(() =>
				usePanelQuery({
					panel: listPanel({}),
					panelId: 'p1',
					queryCapabilities: LIST_PANEL_CAPABILITIES,
				}),
			);
			const [{ keepPreviousData }] = mockUseGetQueryRangeV5.mock.calls[0];
			expect(keepPreviousData).toBe(true);
		});

		it('changes the page size (and re-requests with the new limit) via setPageSize', () => {
			const { result } = renderHook(() =>
				usePanelQuery({
					panel: listPanel({}),
					panelId: 'p1',
					queryCapabilities: LIST_PANEL_CAPABILITIES,
				}),
			);

			act(() => result.current.pagination?.setPageSize(50));

			expect(result.current.pagination?.pageSize).toBe(50);
			const lastCall = mockUseGetQueryRangeV5.mock.calls.at(-1) as [
				{ queryKey: unknown[] },
			];
			// Page size participates in the cache key so each size is its own entry.
			expect(lastCall[0].queryKey).toStrictEqual(expect.arrayContaining([50]));
		});

		// A raw V5 response carrying `rowCount` rows (+ an optional cursor), shaped
		// the way getRawResults reads it.
		const rawResponse = (rowCount: number, nextCursor?: string): unknown => ({
			data: {
				type: 'raw',
				data: {
					results: [
						{
							rows: Array.from({ length: rowCount }, () => ({ data: {} })),
							...(nextCursor ? { nextCursor } : {}),
						},
					],
				},
			},
		});

		const withResponse = (response: unknown): void => {
			mockUseGetQueryRangeV5.mockReturnValue({
				data: response,
				isLoading: false,
				isFetching: false,
				error: null,
			});
		};

		it('starts on page 0 with no prev/next and does not throw before data arrives', () => {
			const { result } = renderHook(() =>
				usePanelQuery({
					panel: listPanel({}),
					panelId: 'p1',
					queryCapabilities: LIST_PANEL_CAPABILITIES,
				}),
			);
			expect(result.current.pagination?.pageIndex).toBe(0);
			expect(result.current.pagination?.canPrev).toBe(false);
			expect(result.current.pagination?.canNext).toBe(false);
		});

		it('drives canNext from the cursor OR a full page (offset fallback for non-timestamp sorts)', () => {
			// Full page, no cursor → the backend's offset path (a non-timestamp sort skips the
			// window/cursor path), so a full page is the has-more signal.
			withResponse(rawResponse(25));
			const fullPage = renderHook(() =>
				usePanelQuery({
					panel: listPanel({}),
					panelId: 'p1',
					queryCapabilities: LIST_PANEL_CAPABILITIES,
				}),
			);
			expect(fullPage.result.current.pagination?.canNext).toBe(true);

			// Partial page, no cursor → the last page.
			withResponse(rawResponse(3));
			const partialPage = renderHook(() =>
				usePanelQuery({
					panel: listPanel({}),
					panelId: 'p1',
					queryCapabilities: LIST_PANEL_CAPABILITIES,
				}),
			);
			expect(partialPage.result.current.pagination?.canNext).toBe(false);

			// Cursor present (even on a partial page) → more rows (timestamp window path).
			withResponse(rawResponse(3, 'cursor-1'));
			const withCursor = renderHook(() =>
				usePanelQuery({
					panel: listPanel({}),
					panelId: 'p1',
					queryCapabilities: LIST_PANEL_CAPABILITIES,
				}),
			);
			expect(withCursor.result.current.pagination?.canNext).toBe(true);
		});

		it('advances pageIndex and enables canPrev after goNext', () => {
			withResponse(rawResponse(25));
			// Stable panel reference: a fresh one each render would change the
			// `queries` identity and trip the offset-reset effect (real props are stable).
			const panel = listPanel({});
			const { result } = renderHook(() =>
				usePanelQuery({
					panel,
					panelId: 'p1',
					queryCapabilities: LIST_PANEL_CAPABILITIES,
				}),
			);
			expect(result.current.pagination?.pageIndex).toBe(0);

			act(() => result.current.pagination?.goNext());

			expect(result.current.pagination?.pageIndex).toBe(1);
			expect(result.current.pagination?.canPrev).toBe(true);
		});

		it('stays defined and zero-paged for a non-raw (scalar) response', () => {
			withResponse({ data: { type: 'scalar', data: { results: [] } } });
			const { result } = renderHook(() =>
				usePanelQuery({
					panel: listPanel({}),
					panelId: 'p1',
					queryCapabilities: LIST_PANEL_CAPABILITIES,
				}),
			);
			expect(result.current.pagination).toBeDefined();
			expect(result.current.pagination?.canNext).toBe(false);
			expect(result.current.pagination?.pageIndex).toBe(0);
		});

		it('ignores a non-positive page size so paging never goes invalid', () => {
			const { result } = renderHook(() =>
				usePanelQuery({
					panel: listPanel({}),
					panelId: 'p1',
					queryCapabilities: LIST_PANEL_CAPABILITIES,
				}),
			);
			act(() => result.current.pagination?.setPageSize(0));
			expect(result.current.pagination?.pageSize).toBe(25);
			expect(result.current.pagination?.pageIndex).toBe(0);
		});
	});

	describe('refresh over a new time window', () => {
		it('retains the previous response for non-paged kinds so a refresh does not blank the panel', () => {
			renderHook(() =>
				usePanelQuery({
					panel: builderPanel(),
					panelId: 'p1',
					queryCapabilities: TIME_SERIES_CAPABILITIES,
				}),
			);
			const [{ keepPreviousData }] = mockUseGetQueryRangeV5.mock.calls[0];
			expect(keepPreviousData).toBe(true);
		});

		it('does not report retained data as previous-page data for non-paged kinds', () => {
			mockUseGetQueryRangeV5.mockReturnValue({
				data: { data: { type: 'time_series' } },
				isLoading: false,
				isFetching: true,
				isPreviousData: true,
				error: null,
			});
			const { result } = renderHook(() =>
				usePanelQuery({
					panel: builderPanel(),
					panelId: 'p1',
					queryCapabilities: TIME_SERIES_CAPABILITIES,
				}),
			);
			expect(result.current.isPreviousData).toBe(false);
			expect(result.current.isFetching).toBe(true);
		});
	});

	describe('cacheTime (auto-refresh OOM guard)', () => {
		const withAutoRefreshDisabled = (disabled: boolean): void => {
			mockUseSelector.mockImplementation((selector: unknown) =>
				(selector as (state: { globalTime: unknown }) => unknown)({
					globalTime: { ...DEFAULT_GLOBAL_TIME, isAutoRefreshDisabled: disabled },
				}),
			);
		};

		it('caches for DASHBOARD_CACHE_TIME when auto-refresh is disabled', () => {
			withAutoRefreshDisabled(true);
			renderHook(() =>
				usePanelQuery({
					panel: builderPanel(),
					panelId: 'p1',
					queryCapabilities: TIME_SERIES_CAPABILITIES,
				}),
			);
			const [{ cacheTime }] = mockUseGetQueryRangeV5.mock.calls[0];
			expect(cacheTime).toBe(DASHBOARD_CACHE_TIME);
		});

		it('drops cacheTime to 0 when auto-refresh is enabled', () => {
			withAutoRefreshDisabled(false);
			renderHook(() =>
				usePanelQuery({
					panel: builderPanel(),
					panelId: 'p1',
					queryCapabilities: TIME_SERIES_CAPABILITIES,
				}),
			);
			const [{ cacheTime }] = mockUseGetQueryRangeV5.mock.calls[0];
			expect(cacheTime).toBe(DASHBOARD_CACHE_TIME_ON_REFRESH_ENABLED);
		});
	});

	describe('with a host query runner', () => {
		const run: jest.MockedFunction<QueryRunner['run']> = jest.fn();
		run.mockResolvedValue({ status: 'success', data: {} } as QueryRangeV5200);
		const runner: QueryRunner = { key: 'public:abc', run };

		beforeEach(() => {
			useDashboardStore.getState().setEditContext({
				dashboardId: 'd1',
				refetch: jest.fn(),
				queryRunner: runner,
			});
		});

		afterEach(() => {
			useDashboardStore
				.getState()
				.setEditContext({ dashboardId: '', refetch: jest.fn() });
		});

		it('keys the cache by the runner and runs the query through it with the panel id', async () => {
			renderHook(() =>
				usePanelQuery({
					panel: builderPanel(),
					panelId: 'p1',
					queryCapabilities: TIME_SERIES_CAPABILITIES,
				}),
			);
			const [{ queryKey, runQueryRange, requestPayload }] =
				mockUseGetQueryRangeV5.mock.calls[0];

			expect(queryKey).toContain('public:abc');
			await runQueryRange(requestPayload);
			expect(runner.run).toHaveBeenCalledWith({
				panelId: 'p1',
				requestPayload,
				signal: undefined,
			});
		});
	});

	it('runs on query_range when no host runner is set', () => {
		renderHook(() =>
			usePanelQuery({
				panel: builderPanel(),
				panelId: 'p1',
				queryCapabilities: TIME_SERIES_CAPABILITIES,
			}),
		);
		const [{ runQueryRange }] = mockUseGetQueryRangeV5.mock.calls[0];

		expect(runQueryRange).toBeUndefined();
	});
});
