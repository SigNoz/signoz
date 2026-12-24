import logEvent from 'api/common/logEvent';
import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import { PANEL_TYPES } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';
import { fakeActionEnvironment } from 'pages/DashboardPage/DashboardContainer/Panels/interactions/__tests__/fixtures';
import { fromPerses } from 'pages/DashboardPage/DashboardContainer/queryV5/persesQueryAdapters';

import { COST_METER_DASHBOARD } from '../dashboard';
import { COST_METER_DRILLDOWN_ACTIONS } from '../drilldownActions';

/** A clicked bar, in seconds as the chart reports it. */
const HOUR = { startTime: 1_700_000_000, endTime: 1_700_003_600 };
const DAY = { startMs: 1_699_950_000_000, endMs: 1_700_036_400_000 };

function actionsFor(
	panelId: string,
	timeRange = DAY,
): {
	ids: string[];
	open: (id: string) => URL;
} {
	const query = fromPerses(
		COST_METER_DASHBOARD.spec.panels[panelId].spec.queries,
		PANEL_TYPES.BAR,
	);
	const env = fakeActionEnvironment(query, { timeRange });
	const actions = COST_METER_DRILLDOWN_ACTIONS.flatMap((source) =>
		source.provide(
			{
				panelId,
				queryName: 'A',
				signal: TelemetrytypesSignalDTO.metrics,
				filters: [],
				timeRange: HOUR,
			},
			env,
		),
	);
	return {
		ids: actions.map((action) => action.id),
		open: (id): URL => {
			actions.find((action) => action.id === id)?.run?.();
			expect(env.close).toHaveBeenCalled();
			const [url, newTab] = jest.mocked(env.navigate).mock.lastCall ?? [''];
			expect(newTab).toBe(true);
			return new URL(url, 'http://app');
		},
	};
}

describe('cost meter drilldown actions', () => {
	it('opens the clicked metric in Meter Explorer over the whole window, not the clicked hour', () => {
		const url = actionsFor('log-count').open('open-meter-explorer');
		expect(url.pathname).toBe(ROUTES.METER_EXPLORER);
		expect(url.searchParams.get('startTime')).toBe(String(DAY.startMs));
		expect(url.searchParams.get('endTime')).toBe(String(DAY.endMs));
		const query = JSON.parse(
			decodeURIComponent(url.searchParams.get('compositeQuery') ?? ''),
		);
		expect(query.builder.queryData[0]).toMatchObject({
			source: 'meter',
			aggregations: [{ metricName: 'signoz.meter.log.count' }],
		});
		expect(logEvent).toHaveBeenCalledWith(DashboardDetailEvents.DrilldownAction, {
			action: 'openMeterExplorer',
		});
	});

	it('offers the logs behind a log panel and the spans behind a span panel', () => {
		expect(actionsFor('log-size').ids).toStrictEqual([
			'open-meter-explorer',
			'view-ingested-logs',
		]);
		expect(actionsFor('total-log-size').open('view-ingested-logs').pathname).toBe(
			ROUTES.LOGS_EXPLORER,
		);
		const spans = actionsFor('span-count').open('view-ingested-spans');
		expect(spans.pathname).toBe(ROUTES.TRACES_EXPLORER);
		expect(spans.searchParams.get('startTime')).toBe(String(HOUR.startTime));
		expect(spans.searchParams.get('endTime')).toBe(String(HOUR.endTime));
		expect(logEvent).toHaveBeenLastCalledWith(
			DashboardDetailEvents.DrilldownAction,
			{ action: 'viewTraces' },
		);
	});

	it("ends the last bar's records where the window does, on the minute", () => {
		const url = actionsFor('log-size', {
			...DAY,
			endMs: HOUR.startTime * 1000 + 1_245_000,
		}).open('view-ingested-logs');
		expect(url.searchParams.get('startTime')).toBe(String(HOUR.startTime));
		expect(url.searchParams.get('endTime')).toBe('1700001240');
	});

	it('offers only Meter Explorer for metric datapoints, which have no records to open', () => {
		expect(actionsFor('metric-datapoints').ids).toStrictEqual([
			'open-meter-explorer',
		]);
	});
});
