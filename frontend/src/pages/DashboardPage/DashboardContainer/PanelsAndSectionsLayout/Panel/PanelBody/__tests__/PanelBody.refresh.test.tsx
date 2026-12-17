// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from 'react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { queryRangeV5 } from 'api/generated/services/querier';
import {
	type DashboardtypesPanelDTO,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { usePanelQuery } from 'pages/DashboardPage/DashboardContainer/hooks/usePanelQuery';
import type { PanelQueryCapabilities } from 'pages/DashboardPage/DashboardContainer/Panels/types/panelCapabilities';
import type { BaseRendererProps } from 'pages/DashboardPage/DashboardContainer/Panels/types/rendererProps';

import PanelBody from '../PanelBody';

/**
 * End-to-end over the real react-query cache: an auto-refresh tick re-keys the panel
 * query on a new time window. The renderer must stay mounted (no full-panel loader)
 * and receive the new response in place.
 */

jest.mock('react-redux', () => ({
	useSelector: jest.fn(),
}));

jest.mock('api/generated/services/querier', () => ({
	queryRangeV5: jest.fn(),
}));

const mockUseSelector = useSelector as unknown as jest.Mock;
const mockQueryRangeV5 = queryRangeV5 as jest.Mock;

const TIME_SERIES_CAPABILITIES: PanelQueryCapabilities = {
	requestType: Querybuildertypesv5RequestTypeDTO.time_series,
	formatTableResultForUI: false,
	bucketedStepInterval: false,
	orderTiebreaker: false,
	serverPaginated: false,
};

const PANEL = {
	kind: 'Panel',
	spec: {
		display: { name: 'P' },
		plugin: { kind: 'signoz/TimeSeriesPanel', spec: {} },
		queries: [
			{
				kind: 'TimeSeriesQuery',
				spec: {
					plugin: {
						kind: 'signoz/BuilderQuery',
						spec: { name: 'A', signal: 'logs', filter: { expression: '' } },
					},
				},
			},
		],
	},
} as unknown as DashboardtypesPanelDTO;

let globalTime = {
	selectedTime: '15m',
	minTime: 1_000_000_000_000_000,
	maxTime: 2_000_000_000_000_000,
	isAutoRefreshDisabled: false,
};

function responseFor(marker: string): unknown {
	return {
		status: 'success',
		data: { type: 'time_series', data: { results: [] }, meta: { marker } },
	};
}

let rendererMounts = 0;

function MarkerRenderer({ data }: BaseRendererProps): JSX.Element {
	// Lazy state init runs once per mount, synchronously during render.
	useState(() => {
		rendererMounts += 1;
		return null;
	});
	const meta = data.response?.data?.meta as { marker?: string } | undefined;
	return <div data-testid="mock-renderer">{meta?.marker}</div>;
}

function Harness(): JSX.Element {
	const { data, isFetching, error, refetch } = usePanelQuery({
		panel: PANEL,
		panelId: 'p1',
		queryCapabilities: TIME_SERIES_CAPABILITIES,
	});
	return (
		<>
			{isFetching && <span data-testid="refetching" />}
			<PanelBody
				Renderer={MarkerRenderer}
				panel={PANEL}
				panelId="p1"
				data={data}
				isFetching={isFetching}
				error={error}
				refetch={refetch}
				onDragSelect={jest.fn()}
			/>
		</>
	);
}

function deferred<T>(): { promise: Promise<T>; resolve: (v: T) => void } {
	let resolve: (v: T) => void = () => {};
	const promise = new Promise<T>((_resolve) => {
		resolve = _resolve;
	});
	return { promise, resolve };
}

beforeEach(() => {
	rendererMounts = 0;
	globalTime = {
		selectedTime: '15m',
		minTime: 1_000_000_000_000_000,
		maxTime: 2_000_000_000_000_000,
		isAutoRefreshDisabled: false,
	};
	mockUseSelector.mockImplementation((selector: unknown) =>
		(selector as (state: { globalTime: typeof globalTime }) => unknown)({
			globalTime,
		}),
	);
	mockQueryRangeV5.mockReset();
});

describe('PanelBody across an auto-refresh tick', () => {
	it('keeps the renderer mounted on a time-window re-key and swaps in the new response', async () => {
		const client = new QueryClient();
		mockQueryRangeV5.mockResolvedValueOnce(responseFor('first'));

		const { rerender } = render(
			<QueryClientProvider client={client}>
				<Harness />
			</QueryClientProvider>,
		);

		await expect(screen.findByText('first')).resolves.toBeInTheDocument();
		expect(rendererMounts).toBe(1);

		// The tick: a new relative window, i.e. a new cache key with no data.
		const second = deferred<unknown>();
		mockQueryRangeV5.mockReturnValueOnce(second.promise);
		globalTime = {
			...globalTime,
			minTime: globalTime.minTime + 30_000_000_000,
			maxTime: globalTime.maxTime + 30_000_000_000,
		};
		rerender(
			<QueryClientProvider client={client}>
				<Harness />
			</QueryClientProvider>,
		);

		// While the new window loads: old chart on screen, refetch flagged, no loader.
		await waitFor(() =>
			expect(screen.getByTestId('refetching')).toBeInTheDocument(),
		);
		expect(screen.queryByTestId('panel-loading')).not.toBeInTheDocument();
		expect(screen.getByText('first')).toBeInTheDocument();

		await act(async () => {
			second.resolve(responseFor('second'));
		});

		await expect(screen.findByText('second')).resolves.toBeInTheDocument();
		expect(screen.queryByTestId('refetching')).not.toBeInTheDocument();
		expect(rendererMounts).toBe(1);
	});

	it('still evicts the superseded window from the cache under auto-refresh (cacheTime 0)', async () => {
		const client = new QueryClient();
		mockQueryRangeV5
			.mockResolvedValueOnce(responseFor('first'))
			.mockResolvedValueOnce(responseFor('second'));

		const { rerender } = render(
			<QueryClientProvider client={client}>
				<Harness />
			</QueryClientProvider>,
		);
		await expect(screen.findByText('first')).resolves.toBeInTheDocument();

		globalTime = {
			...globalTime,
			minTime: globalTime.minTime + 30_000_000_000,
			maxTime: globalTime.maxTime + 30_000_000_000,
		};
		rerender(
			<QueryClientProvider client={client}>
				<Harness />
			</QueryClientProvider>,
		);
		await expect(screen.findByText('second')).resolves.toBeInTheDocument();

		// cacheTime 0 schedules GC on the next macrotask once the entry loses its observer.
		await act(async () => {
			await new Promise((_resolve) => {
				setTimeout(_resolve, 10);
			});
		});
		const panelEntries = client
			.getQueryCache()
			.findAll([REACT_QUERY_KEY.DASHBOARD_GRID_CARD_QUERY_RANGE, 'p1']);
		expect(panelEntries).toHaveLength(1);
	});
});
