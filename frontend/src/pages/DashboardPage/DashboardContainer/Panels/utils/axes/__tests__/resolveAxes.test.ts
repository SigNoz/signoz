import {
	DashboardtypesAxisSideDTO,
	type DashboardtypesAxisThresholdDTO,
	DashboardtypesLineStyleDTO,
	DashboardtypesPrecisionOptionDTO,
	DashboardtypesSecondaryAxisSideDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import {
	buildScaleKeyByColumnKey,
	resolveAxes,
	resolveSeriesScaleKey,
} from '../resolveAxes';
import { axesOf, secondaryAxisOf } from './fixtures';

const PRIMARY_ONLY = new Set(['y']);

const secondary = [
	secondaryAxisOf({
		id: 'lat',
		unit: 'ms',
		side: DashboardtypesSecondaryAxisSideDTO.right,
		softMax: 1000,
		series: ['B', 'C.p99(duration_ms)'],
		chartAppearance: { lineStyle: DashboardtypesLineStyleDTO.dashed },
	}),
	secondaryAxisOf({
		id: 'pct',
		unit: 'percent',
		isLogScale: true,
		series: ['F1'],
	}),
];

describe('resolveAxes', () => {
	it('reads the primary axis from the panel fields, on the left by default', () => {
		const [primary] = resolveAxes({
			axes: axesOf({ softMin: 0, isLogScale: true }),
			unit: 'reqps',
			usedScaleKeys: PRIMARY_ONLY,
		});

		expect(primary).toStrictEqual({
			scaleKey: 'y',
			unit: 'reqps',
			side: 3,
			softMin: 0,
			softMax: undefined,
			isLogScale: true,
			thresholds: [],
			hasSeries: true,
			show: true,
		});
	});

	it('carries each axis label and a secondary axis decimal precision', () => {
		const [primary, lat, pct] = resolveAxes({
			axes: axesOf({
				label: 'Traffic',
				secondary: [
					secondaryAxisOf({
						id: 'lat',
						label: 'Latency',
						decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_1,
						series: ['B'],
					}),
					secondaryAxisOf({ id: 'pct', label: '', series: ['F1'] }),
				],
			}),
			usedScaleKeys: PRIMARY_ONLY,
		});

		expect(primary.label).toBe('Traffic');
		expect(lat).toMatchObject({ label: 'Latency', decimalPrecision: 1 });
		expect(pct).not.toHaveProperty('label');
		expect(pct).not.toHaveProperty('decimalPrecision');
	});

	it('gives every axis the panel decimals until a secondary one has its own', () => {
		const [primary, inherits, overrides] = resolveAxes({
			axes: axesOf({
				secondary: [
					secondaryAxisOf({ id: 'inherits' }),
					secondaryAxisOf({
						id: 'overrides',
						decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_1,
					}),
				],
			}),
			decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_0,
			usedScaleKeys: PRIMARY_ONLY,
		});

		expect(primary.decimalPrecision).toBe(0);
		expect(inherits.decimalPrecision).toBe(0);
		expect(overrides.decimalPrecision).toBe(1);
	});

	it('draws a secondary axis only when it carries series or a threshold', () => {
		const [, bare, withThreshold, withSeries] = resolveAxes({
			axes: axesOf({
				secondary: [
					secondaryAxisOf({ id: 'bare', series: [] }),
					secondaryAxisOf({ id: 'marked' }),
					secondaryAxisOf({ id: 'bound', series: ['B'] }),
				],
			}),
			thresholds: [{ value: 1, color: 'red', axisId: 'marked' }],
			usedScaleKeys: new Set(['y:bound']),
		});

		expect(bare.show).toBe(false);
		expect(withThreshold).toMatchObject({ show: true, hasSeries: false });
		expect(withSeries).toMatchObject({ show: true, hasSeries: true });
	});

	it('hides the primary axis too once every series resolved elsewhere', () => {
		const [primary, lat] = resolveAxes({
			axes: axesOf({ secondary: [secondaryAxisOf({ id: 'lat', series: ['A'] })] }),
			usedScaleKeys: new Set(['y:lat']),
		});

		expect(primary.show).toBe(false);
		expect(lat.show).toBe(true);
	});

	it('derives one axis per secondary entry, keyed by id, with its own side, scale and appearance', () => {
		const [, lat, pct] = resolveAxes({
			axes: axesOf({ side: DashboardtypesAxisSideDTO.right, secondary }),
			usedScaleKeys: PRIMARY_ONLY,
		});

		expect(lat).toMatchObject({
			scaleKey: 'y:lat',
			unit: 'ms',
			side: 1,
			softMax: 1000,
			isLogScale: false,
			appearance: { lineStyle: DashboardtypesLineStyleDTO.dashed },
		});
		expect(pct).toMatchObject({
			scaleKey: 'y:pct',
			unit: 'percent',
			side: 1,
			isLogScale: true,
		});
		expect(pct).not.toHaveProperty('appearance');
	});

	it('draws a threshold with no axis id yet on the primary axis', () => {
		const unsaved = { value: 0, color: '#f00' } as DashboardtypesAxisThresholdDTO;
		const [primary] = resolveAxes({
			axes: undefined,
			unit: 'ms',
			thresholds: [unsaved],
			usedScaleKeys: PRIMARY_ONLY,
		});

		expect(primary.thresholds).toHaveLength(1);
	});

	it('places each threshold on the axis it names and drops one naming no axis', () => {
		const axes = resolveAxes({
			axes: axesOf({ secondary }),
			unit: 'reqps',
			thresholds: [
				{ value: 1000, color: '#0f0', label: 'Capacity', axisId: '' },
				{ value: 500, color: '#f00', label: 'SLO', axisId: 'lat' },
				{ value: 1, color: '#00f', axisId: 'gone' },
			],
			usedScaleKeys: PRIMARY_ONLY,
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
	const scaleKeyByColumnKey = buildScaleKeyByColumnKey(axesOf({ secondary }));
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
			resolveSeriesScaleKey(seriesOf('A'), builderQueries, scaleKeyByColumnKey),
		).toBe('y');
		expect(
			resolveSeriesScaleKey(seriesOf('B'), builderQueries, scaleKeyByColumnKey),
		).toBe('y:lat');
		expect(
			resolveSeriesScaleKey(seriesOf('C', 0), builderQueries, scaleKeyByColumnKey),
		).toBe('y');
		expect(
			resolveSeriesScaleKey(seriesOf('C', 1), builderQueries, scaleKeyByColumnKey),
		).toBe('y:lat');
		expect(
			resolveSeriesScaleKey(seriesOf('F1'), builderQueries, scaleKeyByColumnKey),
		).toBe('y:pct');
	});

	it('falls back to the primary axis when no secondary axis names the series', () => {
		expect(
			resolveSeriesScaleKey(seriesOf('Z'), builderQueries, scaleKeyByColumnKey),
		).toBe('y');
		expect(resolveSeriesScaleKey(seriesOf('B'), builderQueries, new Map())).toBe(
			'y',
		);
	});
});
