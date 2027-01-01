import {
	DashboardtypesFillModeDTO,
	DashboardtypesLineStyleDTO,
	DashboardtypesPrecisionOptionDTO,
	type DashboardtypesSecondaryAxisDTO,
	DashboardtypesSecondaryAxisSideDTO,
	type DashboardtypesTimeSeriesPanelSpecDTO,
} from 'api/generated/services/sigNoz.schemas';
import { UTC_TIMEZONE } from 'components/CustomTimePicker/timezoneUtils';
import {
	type ExtendedSeries,
	FillMode,
	LineStyle,
} from 'lib/uPlotV2/config/types';
import { PanelMode } from 'lib/visualization/panels/types';
import type { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import uPlot from 'uplot';

import {
	axesOf,
	secondaryAxisOf,
} from '../../../../utils/axes/__tests__/fixtures';
import { buildTimeSeriesConfig } from '../buildConfig';

const series: PanelSeries[] = [
	{
		queryName: 'A',
		legend: 'A',
		labels: {},
		values: [
			{ timestamp: 1000, value: 1 },
			{ timestamp: 61000, value: 2 },
		],
		kind: 'series',
		aggregation: { index: 0, alias: 'A' },
	},
];

/** Resolved per-series `spanGaps` values from a built TimeSeries config. */
function spanGapsFor(
	spanGaps: unknown,
	stepIntervals?: Record<string, number>,
): (boolean | number | undefined)[] {
	const spec = {
		chartAppearance: spanGaps ? { spanGaps } : {},
	} as unknown as DashboardtypesTimeSeriesPanelSpecDTO;
	return buildTimeSeriesConfig({
		panelId: 'p1',
		spec,
		builderQueries: [],
		series,
		stepIntervals,
		isDarkMode: false,
		timezone: UTC_TIMEZONE,
		panelMode: PanelMode.DASHBOARD_VIEW,
	})
		.getSeriesSpanGapsOptions()
		.map((o) => o.spanGaps);
}

describe('buildTimeSeriesConfig spanGaps', () => {
	it('floors a numeric threshold below the step interval at the step interval', () => {
		expect(
			spanGapsFor({ fillOnlyBelow: true, fillLessThan: '10s' }, { A: 60 }),
		).toStrictEqual([60]);
	});

	it('keeps a numeric threshold larger than the step interval', () => {
		expect(
			spanGapsFor({ fillOnlyBelow: true, fillLessThan: '300s' }, { A: 60 }),
		).toStrictEqual([300]);
	});

	it('uses the smallest step interval across queries as the floor', () => {
		expect(
			spanGapsFor({ fillOnlyBelow: true, fillLessThan: '10s' }, { A: 60, B: 30 }),
		).toStrictEqual([30]);
	});

	it('leaves boolean span-all (true) untouched', () => {
		expect(spanGapsFor(undefined, { A: 60 })).toStrictEqual([true]);
		// fillOnlyBelow false → resolveSpanGaps returns true → not clamped.
		expect(
			spanGapsFor({ fillOnlyBelow: false, fillLessThan: '10s' }, { A: 60 }),
		).toStrictEqual([true]);
	});

	it('passes a numeric threshold through when no step intervals are known', () => {
		expect(
			spanGapsFor({ fillOnlyBelow: true, fillLessThan: '10s' }),
		).toStrictEqual([10]);
	});
});

describe('buildTimeSeriesConfig partial buckets', () => {
	it('passes partial timestamps (epoch seconds) to the series', () => {
		const config = buildTimeSeriesConfig({
			panelId: 'p1',
			spec: {},
			builderQueries: [],
			series: [
				{
					...series[0],
					values: [
						{ timestamp: 1000, value: 1 },
						{ timestamp: 61000, value: 0.2, partial: true },
					],
				},
			],
			isDarkMode: false,
			timezone: UTC_TIMEZONE,
			panelMode: PanelMode.DASHBOARD_VIEW,
		}).getConfig().series?.[1] as ExtendedSeries;

		expect(config.partialTimestamps).toStrictEqual(new Set([61]));
	});
});

describe('buildTimeSeriesConfig query appearance', () => {
	it('draws a query with its own fields and the rest of the panel', () => {
		const config = buildTimeSeriesConfig({
			panelId: 'p1',
			spec: {
				chartAppearance: {
					fillMode: DashboardtypesFillModeDTO.gradient,
					queries: {
						B: {
							lineStyle: DashboardtypesLineStyleDTO.dashed,
							spanGaps: { fillOnlyBelow: true, fillLessThan: '300s' },
						},
					},
				},
			},
			builderQueries: [],
			series: [series[0], { ...series[0], queryName: 'B', legend: 'B' }],
			isDarkMode: false,
			timezone: UTC_TIMEZONE,
			panelMode: PanelMode.DASHBOARD_VIEW,
		});

		expect(config.series.map(({ props }) => props)).toMatchObject([
			{ lineStyle: LineStyle.Solid, fillMode: FillMode.Gradient, spanGaps: true },
			{ lineStyle: LineStyle.Dashed, fillMode: FillMode.Gradient, spanGaps: 300 },
		]);
	});
});

const LEFT = DashboardtypesSecondaryAxisSideDTO.left;

describe('buildTimeSeriesConfig secondary axes', () => {
	it('draws a series named by a secondary axis on that scale', () => {
		const spec: DashboardtypesTimeSeriesPanelSpecDTO = {
			formatting: { unit: 'reqps' },
			axes: axesOf({
				secondary: [
					secondaryAxisOf({
						id: 'lat',
						unit: 'ms',
						series: ['B'],
					}),
				],
			}),
			thresholds: [{ value: 500, color: '#f00', axisId: 'lat' }],
		};
		const config = buildTimeSeriesConfig({
			panelId: 'p1',
			spec,
			builderQueries: [],
			series: [series[0], { ...series[0], queryName: 'B', legend: 'B' }],
			isDarkMode: false,
			timezone: UTC_TIMEZONE,
			panelMode: PanelMode.DASHBOARD_VIEW,
		});
		const plot = config.getConfig();

		expect(plot.series?.map((s) => s.scale)).toStrictEqual([
			undefined,
			'y',
			'y:lat',
		]);
		expect(plot.axes?.map((axis) => [axis.scale, axis.side])).toStrictEqual([
			['x', 2],
			['y', 3],
			['y:lat', 1],
		]);
		expect(Object.keys(plot.scales ?? {})).toStrictEqual(['x', 'y', 'y:lat']);
		expect(config.getScaleFormats()).toMatchObject({
			y: { unit: 'reqps' },
			'y:lat': { unit: 'ms' },
		});
	});

	it('titles each labelled axis, with the secondary decimals on its scale', () => {
		const build = (
			secondary: DashboardtypesSecondaryAxisDTO[],
		): UPlotConfigBuilder =>
			buildTimeSeriesConfig({
				panelId: 'p1',
				spec: {
					axes: axesOf({ label: 'Traffic', secondary }),
				},
				builderQueries: [],
				series: [series[0], { ...series[0], queryName: 'B', legend: 'B' }],
				isDarkMode: false,
				timezone: UTC_TIMEZONE,
				panelMode: PanelMode.DASHBOARD_VIEW,
			});

		const alone = build([]);
		expect(alone.getScaleFormats().y.title).toBe('Traffic');

		const paired = build([
			secondaryAxisOf({
				id: 'lat',
				label: 'Latency',
				decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_3,
				series: ['B'],
			}),
		]);
		expect(
			Object.values(paired.getScaleFormats()).map(({ title }) => title),
		).toStrictEqual(['Traffic', 'Latency']);
		expect(paired.getScaleFormats()['y:lat'].decimalPrecision).toBe(3);
	});

	it.each([
		{ secondaryKeys: [], strokeType: 'string' },
		{ secondaryKeys: ['B'], strokeType: 'function' },
	])(
		'lets axes dim on focus only past one: $secondaryKeys',
		({ secondaryKeys, strokeType }) => {
			const plot = buildTimeSeriesConfig({
				panelId: 'p1',
				spec: {
					axes: axesOf({
						secondary: secondaryKeys.map((key) =>
							secondaryAxisOf({ id: key, series: [key] }),
						),
					}),
				},
				builderQueries: [],
				series: ['A', ...secondaryKeys].map((queryName) => ({
					...series[0],
					queryName,
					legend: queryName,
				})),
				isDarkMode: true,
				timezone: UTC_TIMEZONE,
				panelMode: PanelMode.DASHBOARD_VIEW,
			}).getConfig();

			expect(plot.axes?.slice(1).map((axis) => typeof axis.stroke)).toStrictEqual(
				['A', ...secondaryKeys].map(() => strokeType),
			);
		},
	);

	it('gives a secondary axis the panel decimals', () => {
		const spec: DashboardtypesTimeSeriesPanelSpecDTO = {
			formatting: { decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_0 },
			axes: axesOf({ secondary: [secondaryAxisOf({ id: 'lat', series: ['A'] })] }),
		};
		const config = buildTimeSeriesConfig({
			panelId: 'p1',
			spec,
			builderQueries: [],
			series,
			isDarkMode: false,
			timezone: UTC_TIMEZONE,
			panelMode: PanelMode.DASHBOARD_VIEW,
		});

		expect(config.getScaleFormats()['y:lat'].decimalPrecision).toBe(0);
	});

	it('moves the gridlines to the secondary axis while the primary series are hidden', () => {
		const { axes = [] } = buildTimeSeriesConfig({
			panelId: 'p1',
			spec: {
				axes: axesOf({
					secondary: [secondaryAxisOf({ id: 'lat', series: ['B'] })],
				}),
			},
			builderQueries: [],
			series: [series[0], { ...series[0], queryName: 'B', legend: 'B' }],
			isDarkMode: false,
			timezone: UTC_TIMEZONE,
			panelMode: PanelMode.DASHBOARD_VIEW,
		}).getConfig();
		const hasGridlines = (isPrimaryOnScreen: boolean): boolean[] => {
			const chart = Object.assign(
				new uPlot(
					{ width: 0, height: 0, series: [] },
					[[]],
					document.createElement('div'),
				),
				{
					axes: axes.map((axis) => ({
						...axis,
						_show: axis.scale !== 'y' || isPrimaryOnScreen,
					})),
				},
			);
			return axes.slice(1).map(({ grid }, index) => {
				const stroke = grid?.stroke;
				return (
					(typeof stroke === 'function' ? stroke(chart, index + 1) : stroke) !==
					'transparent'
				);
			});
		};

		expect(hasGridlines(true)).toStrictEqual([true, false]);
		expect(hasGridlines(false)).toStrictEqual([false, true]);
	});

	it('hands the gridlines to the secondary axis when every series sits on it', () => {
		const spec: DashboardtypesTimeSeriesPanelSpecDTO = {
			axes: axesOf({
				secondary: [secondaryAxisOf({ id: 'lat', unit: 'ms', series: ['A'] })],
			}),
		};
		const plot = buildTimeSeriesConfig({
			panelId: 'p1',
			spec,
			builderQueries: [],
			series,
			isDarkMode: false,
			timezone: UTC_TIMEZONE,
			panelMode: PanelMode.DASHBOARD_VIEW,
		}).getConfig();

		expect(plot.axes?.map((axis) => [axis.scale, axis.show])).toStrictEqual([
			['x', true],
			['y', false],
			['y:lat', true],
		]);
		expect(plot.axes?.[2].grid?.show).toBe(true);
	});

	it('reserves the same margin on every same-side axis that has another outside it', () => {
		const spec: DashboardtypesTimeSeriesPanelSpecDTO = {
			axes: axesOf({
				secondary: [
					secondaryAxisOf({
						id: 'lat',
						label: 'Latency',
						series: ['B'],
						side: LEFT,
					}),
					secondaryAxisOf({ id: 'pct', series: ['C'], side: LEFT }),
				],
			}),
		};
		const config = buildTimeSeriesConfig({
			panelId: 'p1',
			spec,
			builderQueries: [],
			series: ['A', 'B', 'C'].map((queryName) => ({
				...series[0],
				queryName,
				legend: queryName,
			})),
			isDarkMode: false,
			timezone: UTC_TIMEZONE,
			panelMode: PanelMode.DASHBOARD_VIEW,
		});
		// Every axis sits on the left: the primary and the first secondary have one outside them.
		const plot = config.getConfig();
		// Without a font the labels add no width, leaving only the margins to compare.
		const chart = Object.assign(
			new uPlot(
				{ width: 0, height: 0, series: [] },
				[[]],
				document.createElement('div'),
			),
			{ axes: (plot.axes ?? []).map(({ font: _font, ...axis }) => axis) },
		);
		const widths = (plot.axes ?? []).slice(1).map((axis, index) => {
			const size =
				typeof axis.size === 'function'
					? axis.size(chart, ['1'], index + 1, 0)
					: (axis.size ?? 0);
			return size + (axis.labelSize ?? 0);
		});
		const [primary, titled, outermost] = widths;

		expect(primary).toBe(outermost + 8);
		// The title's own 19px band, then the same margin.
		expect(titled).toBe(outermost + 19 + 8);
	});
});
