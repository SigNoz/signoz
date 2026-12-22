import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import { PANEL_TYPES } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import type { ActionEnvironment } from 'pages/DashboardPage/DashboardContainer/Panels/interactions';
import { fromPerses } from 'pages/DashboardPage/DashboardContainer/queryV5/persesQueryAdapters';

import { COST_METER_DASHBOARD } from '../dashboard';
import { COST_METER_DRILLDOWN_ACTIONS } from '../drilldownActions';

const HOUR = { startTime: 1_700_000_000_000, endTime: 1_700_003_600_000 };

function actionsFor(panelId: string): {
	ids: string[];
	open: (id: string) => URL;
} {
	const query = fromPerses(
		COST_METER_DASHBOARD.spec.panels[panelId].spec.queries,
		PANEL_TYPES.BAR,
	);
	const env = {
		query,
		resolvedQuery: query,
		navigate: jest.fn(),
		close: jest.fn(),
	} as unknown as ActionEnvironment;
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
			const [url, newTab] = (env.navigate as jest.Mock).mock.lastCall;
			expect(newTab).toBe(true);
			return new URL(url, 'http://app');
		},
	};
}

describe('cost meter drilldown actions', () => {
	it('opens the clicked metric in Meter Explorer over the clicked hour', () => {
		const url = actionsFor('log-count').open('open-meter-explorer');
		expect(url.pathname).toBe(ROUTES.METER_EXPLORER);
		expect(url.searchParams.get('startTime')).toBe(String(HOUR.startTime));
		expect(url.searchParams.get('endTime')).toBe(String(HOUR.endTime));
		const query = JSON.parse(
			decodeURIComponent(url.searchParams.get('compositeQuery') ?? ''),
		);
		expect(query.builder.queryData[0]).toMatchObject({ source: 'meter' });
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
	});

	it('offers only Meter Explorer for metric datapoints, which have no records to open', () => {
		expect(actionsFor('metric-datapoints').ids).toStrictEqual([
			'open-meter-explorer',
		]);
	});
});
