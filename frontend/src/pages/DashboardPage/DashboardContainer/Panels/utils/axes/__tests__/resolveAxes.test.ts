import {
	DashboardtypesAxisSideDTO,
	DashboardtypesLineStyleDTO,
	DashboardtypesPrecisionOptionDTO,
	DashboardtypesSecondaryAxisSideDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import {
	buildSeriesScaleKeys,
	resolveAxes,
	resolveSeriesScaleKey,
} from '../resolveAxes';

const secondary = [
	{
		id: 'lat',
		unit: 'ms',
		side: DashboardtypesSecondaryAxisSideDTO.right,
		softMax: 1000,
		series: ['B', 'C.p99(duration_ms)'],
		chartAppearance: { lineStyle: DashboardtypesLineStyleDTO.dashed },
	},
	{ id: 'pct', unit: 'percent', isLogScale: true, series: ['F1'] },
];

describe('resolveAxes', () => {
	it('reads the primary axis from the panel fields, on the left by default', () => {
		const [primary] = resolveAxes({
			axes: { softMin: 0, isLogScale: true },
			unit: 'reqps',
		});

		expect(primary).toStrictEqual({
			scaleKey: 'y',
			unit: 'reqps',
			side: 3,
			softMin: 0,
			softMax: undefined,
			isLogScale: true,
			thresholds: [],
			show: true,
		});
	});

	it('carries each axis label and a secondary axis decimal precision', () => {
		const [primary, lat, pct] = resolveAxes({
			axes: {
				label: 'Traffic',
				secondary: [
					{
						id: 'lat',
						label: 'Latency',
						decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_1,
						series: ['B'],
					},
					{ id: 'pct', label: '', series: ['F1'] },
				],
			},
		});

		expect(primary.label).toBe('Traffic');
		expect(lat).toMatchObject({ label: 'Latency', decimalPrecision: 1 });
		expect(pct).not.toHaveProperty('label');
		expect(pct).not.toHaveProperty('decimalPrecision');
	});

	it('gives a secondary axis the panel decimals until it has its own', () => {
		const [, inherits, overrides] = resolveAxes({
			axes: {
				secondary: [
					{ id: 'inherits' },
					{
						id: 'overrides',
						decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_1,
					},
				],
			},
			decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_0,
		});

		expect(inherits.decimalPrecision).toBe(0);
		expect(overrides.decimalPrecision).toBe(1);
	});

	it('draws a secondary axis only when it carries series or a threshold', () => {
		const [, bare, withThreshold, withSeries] = resolveAxes({
			axes: {
				secondary: [
					{ id: 'bare', series: [] },
					{ id: 'marked' },
					{ id: 'bound', series: ['B'] },
				],
			},
			thresholds: [{ value: 1, color: 'red', axisId: 'marked' }],
		});

		expect(bare.show).toBe(false);
		expect(withThreshold.show).toBe(true);
		expect(withSeries.show).toBe(true);
	});

	it('hides the primary axis too once every series resolved elsewhere', () => {
		const [primary, lat] = resolveAxes({
			axes: { secondary: [{ id: 'lat', series: ['A'] }] },
			usedScaleKeys: new Set(['y:lat']),
		});

		expect(primary.show).toBe(false);
		expect(lat.show).toBe(true);
	});

	it('derives one axis per secondary entry, keyed by id, with its own side, scale and appearance', () => {
		const [, lat, pct] = resolveAxes({
			axes: { side: DashboardtypesAxisSideDTO.right, secondary },
		});

		expect(lat).toMatchObject({
			scaleKey: 'y:lat',
			unit: 'ms',
			side: 1,
			softMax: 1000,
			isLogScale: false,
			appearance: { lineStyle: DashboardtypesLineStyleDTO.dashed },
		});
		// A secondary axis with no side sits across from the primary's default: on the right.
		expect(pct).toMatchObject({
			scaleKey: 'y:pct',
			unit: 'percent',
			side: 1,
			isLogScale: true,
		});
		expect(pct).not.toHaveProperty('appearance');
	});

	it('places each threshold on the axis it names and drops one naming no axis', () => {
		const axes = resolveAxes({
			axes: { secondary },
			unit: 'reqps',
			thresholds: [
				{ value: 1000, color: '#0f0', label: 'Capacity' },
				{ value: 500, color: '#f00', label: 'SLO', axisId: 'lat' },
				{ value: 1, color: '#00f', axisId: 'gone' },
			],
		});

		expect(axes.map((axis) => axis.thresholds)).toStrictEqual([
			[
				{
					thresholdValue: 1000,
					thresholdColor: '#0f0',
					thresholdUnit: undefined,
					thresholdLabel: 'Capacity',
				},
			],
			[
				{
					thresholdValue: 500,
					thresholdColor: '#f00',
					thresholdUnit: undefined,
					thresholdLabel: 'SLO',
				},
			],
			[],
		]);
	});
});

describe('resolveSeriesScaleKey', () => {
	const builderQueries: BuilderQuery[] = [
		{ signal: 'traces', name: 'A', aggregations: [{ expression: 'count()' }] },
		{
			signal: 'traces',
			name: 'C',
			aggregations: [
				{ expression: 'count()' },
				{ expression: 'p99(duration_ms)' },
			],
		},
	];
	const seriesScaleKeys = buildSeriesScaleKeys({ secondary });
	const seriesOf = (queryName: string, aggregationIndex = 0): PanelSeries => ({
		queryName,
		legend: queryName,
		labels: {},
		values: [],
		kind: 'series',
		aggregation: { index: aggregationIndex, alias: '' },
	});

	it('keys a series the way Table column units do', () => {
		expect(
			resolveSeriesScaleKey(seriesOf('A'), builderQueries, seriesScaleKeys),
		).toBe('y');
		expect(
			resolveSeriesScaleKey(seriesOf('B'), builderQueries, seriesScaleKeys),
		).toBe('y:lat');
		expect(
			resolveSeriesScaleKey(seriesOf('C', 0), builderQueries, seriesScaleKeys),
		).toBe('y');
		expect(
			resolveSeriesScaleKey(seriesOf('C', 1), builderQueries, seriesScaleKeys),
		).toBe('y:lat');
		expect(
			resolveSeriesScaleKey(seriesOf('F1'), builderQueries, seriesScaleKeys),
		).toBe('y:pct');
	});

	it('falls back to the primary axis when no secondary axis names the series', () => {
		expect(
			resolveSeriesScaleKey(seriesOf('Z'), builderQueries, seriesScaleKeys),
		).toBe('y');
		expect(resolveSeriesScaleKey(seriesOf('B'), builderQueries, new Map())).toBe(
			'y',
		);
	});
});
