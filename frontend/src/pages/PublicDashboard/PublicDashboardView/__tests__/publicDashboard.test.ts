import { getPublicDashboardPanelQueryRangeV2 } from 'api/generated/services/dashboard';
import type {
	DashboardtypesGettablePublicDashboardDataV2DTO,
	Querybuildertypesv5QueryRangeRequestDTO,
} from 'api/generated/services/sigNoz.schemas';

import { getPublicQueryRunner, toContainerDashboard } from '../publicDashboard';

jest.mock('api/generated/services/dashboard', () => ({
	getPublicDashboardPanelQueryRangeV2: jest.fn(),
}));

const published = (
	timeRangeEnabled: boolean,
): DashboardtypesGettablePublicDashboardDataV2DTO =>
	({
		dashboard: {
			spec: {
				duration: '6h',
				variables: [{ kind: 'TextVariable' }],
				panels: {
					p1: {
						spec: {
							plugin: {
								spec: {
									visualization: { timePreference: 'last_1_day', fillSpans: true },
								},
							},
						},
					},
					text: { spec: { plugin: { spec: { text: 'hi' } } } },
				},
			},
		},
		publicDashboard: { timeRangeEnabled, defaultTimeRange: '30m' },
	}) as unknown as DashboardtypesGettablePublicDashboardDataV2DTO;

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
			requestPayload: {
				start: 1000,
				end: 2000,
			} as Querybuildertypesv5QueryRangeRequestDTO,
			signal,
		});

		expect(getPublicDashboardPanelQueryRangeV2).toHaveBeenCalledWith(
			{ id: 'pub-1', key: 'p1' },
			{ startTime: '1000', endTime: '2000' },
			signal,
		);
	});
});
