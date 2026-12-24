import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import type { logInfraExplorerNavigatedEvent } from 'container/InfraMonitoringK8sV2/Base/events';
import { InfraMonitoringEntity } from 'container/InfraMonitoringK8sV2/constants';
import { initialQueriesMap } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import type {
	Action,
	InteractionContext,
} from 'pages/DashboardPage/DashboardContainer/Panels/interactions/types';
import { fakeActionEnvironment } from 'pages/DashboardPage/DashboardContainer/Panels/interactions/__tests__/fixtures';
import {
	collectActions,
	resolveDrilldownSources,
} from 'pages/DashboardPage/DashboardContainer/Panels/interactions/providers';
import type { ActionScope } from 'pages/DashboardPage/DashboardContainer/Panels/interactions/providers/types';

import { getEntityDrilldownActions } from '../drilldownActions';

type LogNavigated = typeof logInfraExplorerNavigatedEvent;

const mockLogNavigated = jest.fn() as jest.MockedFunction<LogNavigated>;
jest.mock('container/InfraMonitoringK8sV2/Base/events', () => ({
	logInfraExplorerNavigatedEvent: (...args: Parameters<LogNavigated>): void =>
		mockLogNavigated(...args),
}));

const START_MS = 1_705_315_200_000;
const END_MS = 1_705_318_800_000;

const env = fakeActionEnvironment(initialQueriesMap.metrics, {
	timeRange: { startMs: START_MS, endMs: END_MS },
});

// A bucket well inside the window, to tell the two apart.
const context: InteractionContext = {
	panelId: 'cpu-usage',
	queryName: 'A',
	signal: TelemetrytypesSignalDTO.metrics,
	filters: [],
	timeRange: { startTime: START_MS + 60_000, endTime: START_MS + 120_000 },
};

function actionsFor(
	kind: ActionScope['kind'],
	selectedInterval = 'custom',
	click: { queryName: string; hasBuilderQuery: boolean } = {
		queryName: 'A',
		hasBuilderQuery: true,
	},
): Action[] {
	return collectActions(
		resolveDrilldownSources(
			getEntityDrilldownActions({
				category: InfraMonitoringEntity.PODS,
				view: 'metrics',
				selectedInterval,
				titleOf: () => 'CPU Usage',
			}),
		),
		{ ...context, queryName: click.queryName },
		env,
		{ kind, hasBuilderQuery: click.hasBuilderQuery },
	);
}

function explorerParams(selectedInterval?: string): URLSearchParams {
	actionsFor('signoz/TimeSeriesPanel', selectedInterval)[0].run?.();
	const [url, newTab] = jest.mocked(env.navigate).mock.lastCall ?? [''];
	expect(url).toContain(`${ROUTES.METRICS_EXPLORER_EXPLORER}?`);
	expect(newTab).toBe(true);
	return new URLSearchParams(url.split('?')[1]);
}

describe('entity drilldown actions', () => {
	beforeEach(() => jest.clearAllMocks());

	it('offers a chart its explorer, and a table nothing', () => {
		expect(
			actionsFor('signoz/TimeSeriesPanel').map(({ label }) => label),
		).toStrictEqual(['Open in Metrics Explorer']);
		expect(actionsFor('signoz/TablePanel')).toStrictEqual([]);
	});

	it('offers it on a formula over disabled queries', () => {
		expect(
			actionsFor('signoz/TimeSeriesPanel', 'custom', {
				queryName: 'F1',
				hasBuilderQuery: false,
			}).map(({ label }) => label),
		).toStrictEqual(['Open in Metrics Explorer']);
	});

	it("opens the explorer on the drawer's whole custom range", () => {
		const params = explorerParams();

		expect(params.get('startTime')).toBe(String(START_MS));
		expect(params.get('endTime')).toBe(String(END_MS));
		expect(params.has('relativeTime')).toBe(false);
		expect(
			JSON.parse(decodeURIComponent(params.get('compositeQuery') ?? '')).builder,
		).toEqual(initialQueriesMap.metrics.builder);
	});

	it('keeps a relative range relative', () => {
		const params = explorerParams('30m');

		expect(params.get('relativeTime')).toBe('30m');
		expect(params.has('startTime')).toBe(false);
	});

	it('logs the navigation with the chart title', () => {
		explorerParams();

		expect(mockLogNavigated).toHaveBeenCalledWith(
			expect.objectContaining({
				destination: 'metrics_explorer',
				source: 'chart_drilldown',
				sourceKey: 'CPU Usage',
				tab: 'metrics',
			}),
		);
	});
});
