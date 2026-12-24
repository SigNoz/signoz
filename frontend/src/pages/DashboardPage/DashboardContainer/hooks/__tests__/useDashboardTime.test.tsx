import type { ReactNode } from 'react';
import { queryRangeV5 } from 'api/generated/services/querier';
import {
	DashboardtypesPanelKindDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	type DashboardtypesPanelDTO,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import {
	createCustomTimeRange,
	GlobalTimeProvider,
	useGlobalTimeQueryInvalidate,
} from 'store/globalTime';
import { act, AllTheProviders, renderHook, waitFor } from 'tests/test-utils';
import type { GlobalReducer } from 'types/reducer/globalTime';

import { toPerses } from '../../queryV5/persesQueryAdapters';
import { useDashboardStore } from '../../store/useDashboardStore';
import { useDashboardTime } from '../useDashboardTime';
import { useHostTimeStore } from '../useHostTimeStore';
import { usePanelQuery } from '../usePanelQuery';

jest.mock('api/generated/services/querier', () => ({
	...jest.requireActual('api/generated/services/querier'),
	queryRangeV5: jest.fn(),
}));

const mockQueryRange = jest.mocked(queryRangeV5);

const NS_PER_MS = 1e6;
const PAGE_TIME: GlobalReducer = {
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

const PANEL: DashboardtypesPanelDTO = {
	kind: DashboardtypesPanelKindDTO.Panel,
	spec: {
		display: { name: 'Logs' },
		links: [],
		plugin: { kind: TimeSeriesKind['signoz/TimeSeriesPanel'], spec: {} },
		queries: toPerses(initialQueriesMap.logs, PANEL_TYPES.TIME_SERIES),
	},
};

function mount<T>(
	useHook: () => T,
	{ inHost }: { inHost: boolean },
): { current: T } {
	return renderHook(useHook, {
		wrapper: ({ children }: { children: ReactNode }): JSX.Element => (
			<AllTheProviders reduxState={{ globalTime: PAGE_TIME }}>
				{inHost ? (
					<GlobalTimeProvider initialTime={HOST_RANGE}>
						{children}
					</GlobalTimeProvider>
				) : (
					children
				)}
			</AllTheProviders>
		),
	}).result;
}

describe('dashboard time', () => {
	beforeEach(() => {
		mockQueryRange.mockReset();
		mockQueryRange.mockResolvedValue({
			status: 'success',
			data: {
				type: Querybuildertypesv5RequestTypeDTO.time_series,
				data: { results: [] },
			},
		});
		useDashboardStore
			.getState()
			.setEditContext({ dashboardId: 'd1', refetch: jest.fn() });
	});

	it("is the page's time outside a provider", () => {
		const result = mount(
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
		const result = mount(() => useDashboardTime(), { inHost: true });

		expect(result.current).toStrictEqual({
			minTime: HOST_START_MS * NS_PER_MS,
			maxTime: HOST_END_MS * NS_PER_MS,
			selectedTime: HOST_RANGE,
			isAutoRefreshDisabled: true,
		});
	});

	it("queries the host's window, and again when the host refreshes a custom range", async () => {
		const result = mount(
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
});
