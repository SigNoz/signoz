import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from 'react-query';
// eslint-disable-next-line no-restricted-imports -- global time still lives in redux
import { Provider } from 'react-redux';
import { act, renderHook, waitFor } from '@testing-library/react';
import { queryRangeV5 } from 'api/generated/services/querier';
import {
	type DashboardtypesPanelDTO,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import {
	createCustomTimeRange,
	GlobalTimeProvider,
	useGlobalTimeQueryInvalidate,
	useGlobalTimeStoreApi,
} from 'store/globalTime';
import { TestRouter } from 'tests/router';

import { useExtendTimeWindow } from '../../Panels/components/NoData/useExtendTimeWindow';
import { usePanelInteractions } from '../../PanelsAndSectionsLayout/Panel/hooks/usePanelInteractions';
import { useDashboardStore } from '../../store/useDashboardStore';
import { useDashboardTime, useHostTimeStore } from '../useDashboardTime';
import { usePanelQuery } from '../usePanelQuery';

jest.mock('api/generated/services/querier', () => ({
	...jest.requireActual('api/generated/services/querier'),
	queryRangeV5: jest.fn(),
}));

const mockQueryRange = queryRangeV5 as unknown as jest.Mock;

const NS_PER_MS = 1e6;
const PAGE_TIME = {
	selectedTime: 'custom',
	minTime: 1_600_000_000_000 * NS_PER_MS,
	maxTime: 1_600_003_600_000 * NS_PER_MS,
	isAutoRefreshDisabled: true,
	loading: false,
	selectedAutoRefreshInterval: '',
};
const HOST_START_MS = 1_500_000_000_000;
const HOST_END_MS = 1_500_001_800_000;
const HOST_RANGE = createCustomTimeRange(
	HOST_START_MS * NS_PER_MS,
	HOST_END_MS * NS_PER_MS,
);

const PANEL = {
	kind: 'Panel',
	spec: {
		plugin: { kind: 'signoz/TimeSeriesPanel', spec: {} },
		queries: [
			{
				kind: 'time_series',
				spec: {
					plugin: {
						kind: 'signoz/BuilderQuery',
						spec: { name: 'A', signal: 'logs' },
					},
				},
			},
		],
	},
} as unknown as DashboardtypesPanelDTO;

const mockStore = configureStore([thunk]);

function mount<T>(
	useHook: () => T,
	{ inHost }: { inHost: boolean },
): { result: { current: T }; store: ReturnType<typeof mockStore> } {
	const store = mockStore({ globalTime: PAGE_TIME });
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	const { result } = renderHook(useHook, {
		wrapper: ({ children }: { children: ReactNode }): JSX.Element => (
			<Provider store={store}>
				<QueryClientProvider client={client}>
					<TestRouter>
						<NuqsTestingAdapter>
							{inHost ? (
								<GlobalTimeProvider initialTime={HOST_RANGE}>
									{children}
								</GlobalTimeProvider>
							) : (
								children
							)}
						</NuqsTestingAdapter>
					</TestRouter>
				</QueryClientProvider>
			</Provider>
		),
	});
	return { result, store };
}

describe('dashboard time', () => {
	beforeEach(() => {
		mockQueryRange.mockReset();
		mockQueryRange.mockResolvedValue({ status: 'success', data: {} });
		useDashboardStore
			.getState()
			.setEditContext({ dashboardId: 'd1', refetch: jest.fn() });
	});

	it("is the page's time outside a provider", () => {
		const { result } = mount(
			() => ({ time: useDashboardTime(), host: useHostTimeStore() }),
			{ inHost: false },
		);

		expect(result.current.host).toBeNull();
		expect(result.current.time).toMatchObject({
			minTime: PAGE_TIME.minTime,
			maxTime: PAGE_TIME.maxTime,
		});
	});

	it("is the host's time inside a provider", () => {
		const { result } = mount(() => useDashboardTime(), { inHost: true });

		expect(result.current).toStrictEqual({
			minTime: HOST_START_MS * NS_PER_MS,
			maxTime: HOST_END_MS * NS_PER_MS,
			selectedTime: HOST_RANGE,
			isAutoRefreshDisabled: true,
		});
	});

	it("queries the host's window, and again when the host refreshes a custom range", async () => {
		const { result } = mount(
			() => ({
				query: usePanelQuery({
					panel: PANEL,
					panelId: 'p1',
					queryCapabilities: {
						requestType: Querybuildertypesv5RequestTypeDTO.time_series,
						formatTableResultForUI: false,
						bucketedStepInterval: false,
						orderTiebreaker: false,
						serverPaginated: false,
					},
				}),
				refresh: useGlobalTimeQueryInvalidate(),
			}),
			{ inHost: true },
		);

		await waitFor(() => expect(mockQueryRange).toHaveBeenCalledTimes(1));
		expect(mockQueryRange.mock.calls[0][0]).toMatchObject({
			start: HOST_START_MS,
			end: HOST_END_MS,
		});
		await waitFor(() => expect(result.current.query.isFetching).toBe(false));

		await act(async () => {
			await result.current.refresh();
		});

		expect(mockQueryRange).toHaveBeenCalledTimes(2);
	});

	it("zooms the host's time and leaves the page's alone", () => {
		const { result, store } = mount(
			() => ({
				interactions: usePanelInteractions(),
				host: useGlobalTimeStoreApi(),
			}),
			{ inHost: true },
		);

		act(() =>
			result.current.interactions.onDragSelect(
				HOST_START_MS + 60_000,
				HOST_START_MS + 120_000,
			),
		);

		expect(result.current.host.getState().selectedTime).toBe(
			createCustomTimeRange(
				(HOST_START_MS + 60_000) * NS_PER_MS,
				(HOST_START_MS + 120_000) * NS_PER_MS,
			),
		);
		expect(store.getActions()).toHaveLength(0);
	});

	it("extends the host's time and leaves the page's alone", () => {
		const { result, store } = mount(
			() => ({ window: useExtendTimeWindow(), host: useGlobalTimeStoreApi() }),
			{ inHost: true },
		);

		act(() => result.current.window.extend());

		const { minTime, maxTime } =
			result.current.host.getState().lastComputedMinMax;
		expect(maxTime - minTime).toBeGreaterThan(
			(HOST_END_MS - HOST_START_MS) * NS_PER_MS,
		);
		expect(store.getActions()).toHaveLength(0);
	});
});
