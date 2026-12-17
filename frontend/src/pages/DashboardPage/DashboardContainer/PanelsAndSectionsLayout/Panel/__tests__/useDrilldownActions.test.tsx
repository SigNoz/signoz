import { act, renderHook } from '@testing-library/react';
import {
	type DashboardtypesPanelDTO,
	TelemetrytypesSignalDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { DrilldownContext } from 'pages/DashboardPage/DashboardContainer/Panels/types/drilldown';
import { EQueryType } from 'types/common/dashboard';

import {
	DrilldownView,
	useDrilldownActions,
} from '../hooks/useDrilldownActions';

const mockNavigate = jest.fn();
const mockOpenInNewTab = jest.fn();
let mockResolved = { resolvedQuery: 'RESOLVED_QUERY', isResolving: false };
let mockVariableActions: unknown[] = [{ fieldName: 'service.name' }];

// The engine is tested for what it derives and wires; each boundary it composes has its
// own suite, so they are stubbed here the way useDrilldown's suite stubs them.
jest.mock('../hooks/useViewPanel', () => ({
	useViewPanel: (): unknown => ({ openViewWithQuery: jest.fn() }),
}));
jest.mock('../hooks/useResolvedDrilldownQuery', () => ({
	useResolvedDrilldownQuery: (): unknown => mockResolved,
}));
jest.mock('../hooks/useDrilldownBreakout', () => ({
	useDrilldownBreakout: (): unknown => ({
		queryData: { queryName: 'A' },
		onBreakout: jest.fn(),
	}),
}));
jest.mock('../hooks/useDrilldownDashboardVariables', () => ({
	useDrilldownDashboardVariables: (): unknown => ({
		actions: mockVariableActions,
	}),
}));
jest.mock('../hooks/useDrilldownContextVariables', () => ({
	useDrilldownContextVariables: (): unknown => ({}),
}));
jest.mock('container/QueryTable/Drilldown/useBaseDrilldownNavigate', () => ({
	__esModule: true,
	default: (): unknown => mockNavigate,
}));
jest.mock('container/QueryTable/Drilldown/drilldownUtils', () => ({
	addFilterToQuery: jest.fn(() => 'REFINED_QUERY'),
	getAggregateColumnHeader: (): unknown => ({
		aggregations: 'sum(x)',
		dataSource: 'metrics',
	}),
	getBaseMeta: (): unknown => undefined,
	isNumberDataType: (): boolean => false,
}));
jest.mock(
	'pages/DashboardPage/DashboardContainer/queryV5/persesQueryAdapters',
	() => ({
		fromPerses: (): string => 'V1_QUERY',
		toPerses: jest.fn(() => [{ kind: 'REFINED' }]),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/Panels/utils/getBuilderQueries',
	() => ({ getBuilderQueries: (): unknown => [{ name: 'A' }] }),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/Panels/utils/getPanelQueryType',
	() => ({ getPanelQueryType: (): unknown => EQueryType.QUERY_BUILDER }),
);
jest.mock('pages/DashboardPage/DashboardContainer/Panels/registry', () => ({
	getPanelDefinition: (kind: string): unknown => ({
		mode: 'query',
		actions: { drilldown: kind !== 'signoz/ListPanel' },
	}),
}));
jest.mock('utils/navigation', () => ({
	openInNewTab: (...args: unknown[]): void => mockOpenInNewTab(...args),
}));

function panelOfKind(
	kind: string,
	links: Array<Record<string, unknown>> = [],
): DashboardtypesPanelDTO {
	return {
		spec: { plugin: { kind, spec: {} }, queries: [{ x: 1 }], links },
		display: { name: 'P' },
	} as unknown as DashboardtypesPanelDTO;
}

const tsPanel = panelOfKind('signoz/TimeSeriesPanel');

const aggregateContext: DrilldownContext = {
	queryName: 'A',
	signal: TelemetrytypesSignalDTO.metrics,
	filters: [],
	label: 'frontend',
	seriesColor: '#fff',
};

function renderEngine(
	context: DrilldownContext | null,
	panel = tsPanel,
	onDone = jest.fn(),
): ReturnType<
	typeof renderHook<
		ReturnType<typeof useDrilldownActions>,
		DrilldownContext | null
	>
> & {
	onDone: jest.Mock;
} {
	const hook = renderHook(
		(current: DrilldownContext | null) =>
			useDrilldownActions({ panel, panelId: 'p1', context: current, onDone }),
		{ initialProps: context },
	);
	return { ...hook, onDone };
}

describe('useDrilldownActions', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockResolved = { resolvedQuery: 'RESOLVED_QUERY', isResolving: false };
		mockVariableActions = [{ fieldName: 'service.name' }];
	});

	it('is enabled for a drillable kind and disabled for one that opts out', () => {
		expect(renderEngine(null).result.current.isEnabled).toBe(true);
		expect(
			renderEngine(null, panelOfKind('signoz/ListPanel')).result.current.isEnabled,
		).toBe(false);
	});

	it('titles the actions with the series label, else the aggregation expression', () => {
		expect(renderEngine(aggregateContext).result.current.title).toBe('frontend');
		expect(
			renderEngine({ ...aggregateContext, label: undefined }).result.current.title,
		).toBe('sum(x)');
		expect(renderEngine(null).result.current.title).toBe('');
	});

	it('returns to the main stack whenever the context changes', () => {
		const { result, rerender } = renderEngine(aggregateContext);

		act(() => result.current.setView(DrilldownView.Breakout));
		expect(result.current.view).toBe(DrilldownView.Breakout);

		rerender({ ...aggregateContext, label: 'cart' });
		expect(result.current.view).toBe(DrilldownView.Main);
	});

	it('navigates to logs and traces, but not while dashboard variables resolve', () => {
		const { result } = renderEngine(aggregateContext);
		act(() => result.current.viewLogs());
		act(() => result.current.viewTraces());
		expect(mockNavigate.mock.calls).toStrictEqual([
			['view_logs'],
			['view_traces'],
		]);

		mockResolved = { resolvedQuery: 'RESOLVED_QUERY', isResolving: true };
		const resolving = renderEngine(aggregateContext);
		expect(resolving.result.current.isResolving).toBe(true);
		act(() => resolving.result.current.viewLogs());
		expect(mockNavigate).toHaveBeenCalledTimes(2);
	});

	it('lists the auto links from the clicked point before the panel links', () => {
		const panel = panelOfKind('signoz/TimeSeriesPanel', [
			{ name: 'Runbook', url: 'https://runbook', renderVariables: false },
		]);
		const { result } = renderEngine(
			{
				...aggregateContext,
				filters: [{ filterKey: 'trace_id', filterValue: 'abc', operator: '=' }],
			},
			panel,
		);

		expect(result.current.links).toStrictEqual([
			{
				id: 'view-trace-details',
				label: 'View Trace Details',
				url: '/trace/abc',
				targetBlank: true,
			},
			{ id: '0', label: 'Runbook', url: 'https://runbook', targetBlank: true },
		]);
	});

	it('opens a link in a new tab and reports the action done', () => {
		const { result, onDone } = renderEngine(aggregateContext);

		act(() =>
			result.current.openLink({
				id: 'x',
				label: 'x',
				url: '/x',
				targetBlank: false,
			}),
		);

		expect(mockOpenInNewTab).toHaveBeenCalledWith('/x', false);
		expect(onDone).toHaveBeenCalledTimes(1);
	});

	it('passes the dashboard variable actions through', () => {
		expect(renderEngine(aggregateContext).result.current.variables).toHaveLength(
			1,
		);
		mockVariableActions = [];
		expect(renderEngine(aggregateContext).result.current.variables).toHaveLength(
			0,
		);
	});
});
