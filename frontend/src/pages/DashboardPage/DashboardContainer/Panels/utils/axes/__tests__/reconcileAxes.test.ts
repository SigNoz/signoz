import {
	type DashboardtypesPanelSpecDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
} from 'api/generated/services/sigNoz.schemas';
import { getQueryColumnKeys } from 'pages/DashboardPage/DashboardContainer/Panels/utils/getQueryColumnKeys';

import {
	dropDanglingThresholdAxes,
	pruneSecondaryAxisSeries,
} from '../reconcileAxes';

jest.mock(
	'pages/DashboardPage/DashboardContainer/Panels/utils/getQueryColumnKeys',
	() => ({ getQueryColumnKeys: jest.fn() }),
);

const specWithAxes = (series: string[]): DashboardtypesPanelSpecDTO =>
	({
		queries: [],
		plugin: {
			kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
			spec: { axes: { secondary: [{ id: 'lat', series }] } },
		},
	}) as unknown as DashboardtypesPanelSpecDTO;

describe('dropDanglingThresholdAxes', () => {
	it('moves a threshold naming a removed axis to the primary axis and leaves the rest', () => {
		expect(
			dropDanglingThresholdAxes(
				[
					{ value: 1, color: 'red', axis: 'lat' },
					{ value: 2, color: 'red', axis: 'gone' },
					{ value: 3, color: 'red' },
				],
				{ secondary: [{ id: 'lat' }] },
			),
		).toStrictEqual([
			{ value: 1, color: 'red', axis: 'lat' },
			{ value: 2, color: 'red', axis: '' },
			{ value: 3, color: 'red' },
		]);
	});
});

describe('pruneSecondaryAxisSeries', () => {
	it('drops series keys the queries no longer produce', () => {
		jest.mocked(getQueryColumnKeys).mockReturnValue({
			valueKeys: new Set(['A']),
			groupKeys: new Set(),
		});

		const pruned = pruneSecondaryAxisSeries(specWithAxes(['A', 'B']));

		expect(
			(pruned.plugin.spec as { axes: { secondary: { series: string[] }[] } }).axes
				.secondary[0].series,
		).toStrictEqual(['A']);
	});

	it('keeps every key when a query cannot name its columns before a run', () => {
		jest.mocked(getQueryColumnKeys).mockReturnValue(null);
		const spec = specWithAxes(['A', 'B']);

		expect(pruneSecondaryAxisSeries(spec)).toBe(spec);
	});
});
