import {
	type DashboardtypesPanelSpecDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5CompositeQueryDTOKind as CompositeQueryKind,
	DashboardtypesThresholdAxisDTO,
	Querybuildertypesv5QueryEnvelopeClickHouseSQLDTOType as ClickHouseType,
	type Querybuildertypesv5QueryEnvelopeDTO,
	Querybuildertypesv5QueryEnvelopePromQLDTOType as PromQLType,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { AnyThreshold } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import {
	pruneSecondaryAxes,
	reassignDanglingThresholds,
} from '../reconcileAxes';

import { updatePluginSlice } from '../../pluginSlice';
import { axesOf, secondaryAxisOf } from './fixtures';

const promQLQuery = (
	name: string,
	disabled = false,
): Querybuildertypesv5QueryEnvelopeDTO => ({
	type: PromQLType.promql,
	spec: { name, query: 'up', disabled },
});

const specWithAxes = (
	series: string[],
	queries: Querybuildertypesv5QueryEnvelopeDTO[],
): DashboardtypesPanelSpecDTO => ({
	display: { name: '' },
	queries: [
		{
			kind: Querybuildertypesv5RequestTypeDTO.time_series,
			spec: {
				plugin: {
					kind: CompositeQueryKind['signoz/CompositeQuery'],
					spec: { queries },
				},
			},
		},
	],
	plugin: {
		kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
		spec: {
			axes: axesOf({ secondary: [secondaryAxisOf({ id: 'lat', series })] }),
		},
	},
});

const seriesOnAxis = (series: string[]): object => ({
	plugin: { spec: { axes: { secondary: [{ series }] } } },
});

/** A panel whose axis `lat` reads in ms, and is the one removed. */
const specWithUnits = (unit?: string): DashboardtypesPanelSpecDTO => ({
	display: { name: '' },
	queries: [],
	plugin: {
		kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
		spec: {
			formatting: { unit },
			axes: axesOf({ secondary: [secondaryAxisOf({ id: 'lat', unit: 'ms' })] }),
		},
	},
});

describe('reassignDanglingThresholds', () => {
	it('moves a threshold naming a removed axis to the primary axis and leaves the rest', () => {
		expect(
			reassignDanglingThresholds(
				specWithUnits(),
				[
					{ value: 1, color: 'red', axisId: 'lat' },
					{ value: 2, color: 'red', axisId: 'gone' },
					{ value: 3, color: 'red', axisId: '' },
				],
				{ secondary: [secondaryAxisOf({ id: 'lat' })] },
			),
		).toStrictEqual([
			{ value: 1, color: 'red', axisId: 'lat' },
			{ value: 2, color: 'red', axisId: '' },
			{ value: 3, color: 'red', axisId: '' },
		]);
	});

	it.each([
		{ primaryUnit: 's', unit: undefined, expected: ['ms'] },
		{ primaryUnit: 's', unit: 'us', expected: ['us'] },
		{ primaryUnit: undefined, unit: undefined, expected: ['ms'] },
		{ primaryUnit: '{jobs}', unit: '{jobs}', expected: ['{jobs}'] },
		{ primaryUnit: '{jobs}', unit: undefined, expected: ['ms'] },
		{ primaryUnit: 'reqps', unit: undefined, expected: [] },
		{ primaryUnit: 'reqps', unit: 's', expected: [] },
	])(
		'moves a $unit threshold off an ms axis onto a $primaryUnit one as $expected',
		({ primaryUnit, unit, expected }) => {
			const moved = reassignDanglingThresholds(
				specWithUnits(primaryUnit),
				[{ value: 500, color: 'red', axisId: 'lat', unit }],
				{ secondary: [] },
			);

			expect(moved?.map((threshold) => threshold.unit)).toStrictEqual(expected);
		},
	);

	it("keeps Scatter's x and y thresholds", () => {
		const thresholds: AnyThreshold[] = [
			{ value: 1, color: 'red', axis: DashboardtypesThresholdAxisDTO.x },
		];

		expect(
			reassignDanglingThresholds(specWithUnits(), thresholds, undefined),
		).toStrictEqual(thresholds);
	});
});

describe('pruneSecondaryAxes', () => {
	it('drops series keys the queries no longer produce, PromQL included', () => {
		expect(
			pruneSecondaryAxes(specWithAxes(['A', 'B'], [promQLQuery('A')])),
		).toMatchObject(seriesOnAxis(['A']));
	});

	it('keeps the keys of a disabled query', () => {
		expect(
			pruneSecondaryAxes(
				specWithAxes(['A', 'B'], [promQLQuery('A'), promQLQuery('B', true)]),
			),
		).toMatchObject(seriesOnAxis(['A', 'B']));
	});

	it('keeps every key when a ClickHouse query cannot name its columns before a run', () => {
		const spec = specWithAxes(
			['A', 'B'],
			[
				{
					type: ClickHouseType.clickhouse_sql,
					spec: { name: 'A', query: 'SELECT 1' },
				},
			],
		);

		expect(pruneSecondaryAxes(spec)).toStrictEqual(spec);
	});

	it.each([
		{ name: 'its only query is gone', series: ['B'], query: promQLQuery('A') },
		{ name: 'it never had a series', series: [], query: promQLQuery('A') },
		{
			name: 'it never had a series, on a ClickHouse panel',
			series: [],
			query: {
				type: ClickHouseType.clickhouse_sql,
				spec: { name: 'A', query: 'SELECT 1' },
			},
		},
	])(
		'drops an axis when $name and moves its thresholds to the primary axis',
		({ series, query }) => {
			const spec = updatePluginSlice(specWithAxes(series, [query]), 'thresholds', [
				{ value: 1, color: 'red', axisId: 'lat' },
			]);

			expect(pruneSecondaryAxes(spec)).toMatchObject({
				plugin: {
					spec: {
						axes: { secondary: [] },
						thresholds: [{ value: 1, color: 'red', axisId: '' }],
					},
				},
			});
		},
	);
});
