import {
	type DashboardtypesPanelSpecDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	DashboardtypesThresholdAxisDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { AnyThreshold } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { getQueryColumnKeys } from 'pages/DashboardPage/DashboardContainer/Panels/utils/getQueryColumnKeys';
import { getTableColumnKeys } from 'pages/DashboardPage/DashboardContainer/Panels/utils/getTableColumnKeys';

import {
	moveDanglingThresholdsToPrimary,
	pruneSecondaryAxisSeries,
} from '../reconcileAxes';

import { axesOf, secondaryAxisOf } from './fixtures';

jest.mock(
	'pages/DashboardPage/DashboardContainer/Panels/utils/getQueryColumnKeys',
	() => ({ getQueryColumnKeys: jest.fn() }),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/Panels/utils/getTableColumnKeys',
	() => ({ getTableColumnKeys: jest.fn() }),
);

const RESOLVABLE_COLUMNS = {
	valueKeys: new Set<string>(),
	groupKeys: new Set<string>(),
};

const specWithAxes = (series: string[]): DashboardtypesPanelSpecDTO => ({
	display: { name: '' },
	queries: [],
	plugin: {
		kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
		spec: {
			axes: axesOf({ secondary: [secondaryAxisOf({ id: 'lat', series })] }),
		},
	},
});

describe('moveDanglingThresholdsToPrimary', () => {
	it('moves a threshold naming a removed axis to the primary axis and leaves the rest', () => {
		expect(
			moveDanglingThresholdsToPrimary(
				[
					{ value: 1, color: 'red', axisId: 'lat' },
					{ value: 2, color: 'red', axisId: 'gone' },
					{ value: 3, color: 'red' },
				],
				{ secondary: [secondaryAxisOf({ id: 'lat' })] },
			),
		).toStrictEqual([
			{ value: 1, color: 'red', axisId: 'lat' },
			{ value: 2, color: 'red', axisId: '' },
			{ value: 3, color: 'red' },
		]);
	});

	it("keeps Scatter's x and y thresholds", () => {
		const thresholds: AnyThreshold[] = [
			{ value: 1, color: 'red', axis: DashboardtypesThresholdAxisDTO.x },
		];

		expect(moveDanglingThresholdsToPrimary(thresholds, undefined)).toStrictEqual(
			thresholds,
		);
	});
});

describe('pruneSecondaryAxisSeries', () => {
	it('drops series keys the queries no longer produce', () => {
		jest.mocked(getQueryColumnKeys).mockReturnValue(RESOLVABLE_COLUMNS);
		jest.mocked(getTableColumnKeys).mockReturnValue(['A']);

		const pruned = pruneSecondaryAxisSeries(specWithAxes(['A', 'B']));

		expect(
			(pruned.plugin.spec as { axes: { secondary: { series: string[] }[] } }).axes
				.secondary[0].series,
		).toStrictEqual(['A']);
	});

	it('keeps the keys of a disabled query', () => {
		jest.mocked(getQueryColumnKeys).mockReturnValue(RESOLVABLE_COLUMNS);
		jest
			.mocked(getTableColumnKeys)
			.mockImplementation((_queries, options) =>
				options?.includeDisabled ? ['A', 'B'] : ['A'],
			);

		const pruned = pruneSecondaryAxisSeries(specWithAxes(['A', 'B']));

		expect(
			(pruned.plugin.spec as { axes: { secondary: { series: string[] }[] } }).axes
				.secondary[0].series,
		).toStrictEqual(['A', 'B']);
	});

	it('keeps every key when a query cannot name its columns before a run', () => {
		jest.mocked(getQueryColumnKeys).mockReturnValue(null);
		const spec = specWithAxes(['A', 'B']);

		expect(pruneSecondaryAxisSeries(spec)).toBe(spec);
	});
});
