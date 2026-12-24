import { getPublicDashboardPanelQueryRangeV2 } from 'api/generated/services/dashboard';
import {
	type DashboardtypesGettablePublicDashboardDataV2DTO,
	type DashboardtypesPanelDTO,
	DashboardtypesPanelKindDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTextPanelSpecDTOKind as TextKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	DashboardtypesTimePreferenceDTO,
} from 'api/generated/services/sigNoz.schemas';
import { dashboardResponse } from 'pages/DashboardPage/stories/__story_mockdata__/dashboard';

import { getPublicQueryRunner, toContainerDashboard } from '../publicDashboard';

jest.mock('api/generated/services/dashboard', () => ({
	getPublicDashboardPanelQueryRangeV2: jest.fn(),
}));

const panel = (
	plugin: DashboardtypesPanelDTO['spec']['plugin'],
): DashboardtypesPanelDTO => ({
	kind: DashboardtypesPanelKindDTO.Panel,
	spec: { display: { name: '' }, links: [], plugin, queries: [] },
});

const published = (
	timeRangeEnabled: boolean,
): DashboardtypesGettablePublicDashboardDataV2DTO => {
	const { data } = dashboardResponse({
		panels: 0,
		sectioned: false,
		variables: ['query'],
		locked: true,
		duration: '6h',
	});
	return {
		dashboard: {
			...data,
			spec: {
				...data.spec,
				panels: {
					p1: panel({
						kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
						spec: {
							visualization: {
								timePreference: DashboardtypesTimePreferenceDTO.last_1_day,
								fillSpans: true,
							},
						},
					}),
					text: panel({ kind: TextKind['signoz/TextPanel'], spec: { text: 'hi' } }),
				},
			},
		},
		publicDashboard: { timeRangeEnabled, defaultTimeRange: '30m' },
	};
};

describe('toContainerDashboard', () => {
	it("takes the public id and drops the variables and the dashboard's own duration", () => {
		const dashboard = toContainerDashboard('pub-1', published(true));

		expect(dashboard?.id).toBe('pub-1');
		expect(dashboard?.spec.variables).toStrictEqual([]);
		expect(dashboard?.spec.duration).toBeUndefined();
	});

	it("keeps a panel's own time range only when the server will honor it", () => {
		const data = published(false);
		const original = data.dashboard?.spec.panels;

		expect(
			toContainerDashboard('pub-1', published(true))?.spec.panels.p1,
		).toStrictEqual(original?.p1);
		expect(
			toContainerDashboard('pub-1', data)?.spec.panels.p1?.spec.plugin.spec,
		).toStrictEqual({ visualization: { fillSpans: true } });
		expect(original?.p1).toStrictEqual(
			published(false).dashboard?.spec.panels.p1,
		);
	});
});

describe('getPublicQueryRunner', () => {
	it('sends the panel key and the time range, never the query', () => {
		const { signal } = new AbortController();
		void getPublicQueryRunner('pub-1').run({
			panelId: 'p1',
			requestPayload: { start: 1000, end: 2000 },
			signal,
		});

		expect(getPublicDashboardPanelQueryRangeV2).toHaveBeenCalledWith(
			{ id: 'pub-1', key: 'p1' },
			{ startTime: '1000', endTime: '2000' },
			signal,
		);
	});
});
