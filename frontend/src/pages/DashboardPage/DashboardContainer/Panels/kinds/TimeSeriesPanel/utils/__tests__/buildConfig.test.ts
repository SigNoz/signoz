import {
	DashboardtypesLineStyleDTO,
	DashboardtypesPrecisionOptionDTO,
	type DashboardtypesSecondaryAxisDTO,
	DashboardtypesSecondaryAxisSideDTO,
	type DashboardtypesTimeSeriesPanelSpecDTO,
} from 'api/generated/services/sigNoz.schemas';
import { UTC_TIMEZONE } from 'components/CustomTimePicker/timezoneUtils';
import { type ExtendedSeries, LineStyle } from 'lib/uPlotV2/config/types';
import { PanelMode } from 'lib/visualization/panels/types';
import type { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import type uPlot from 'uplot';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';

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
			spec: {} as DashboardtypesTimeSeriesPanelSpecDTO,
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

const LEFT = DashboardtypesSecondaryAxisSideDTO.left;

describe('buildTimeSeriesConfig secondary axes', () => {
	it('draws a series named by a secondary axis on that scale with the axis appearance', () => {
		const spec = {
			formatting: { unit: 'reqps' },
			axes: axesOf({
				secondary: [
					secondaryAxisOf({
						id: 'lat',
						unit: 'ms',
						series: ['B'],
						chartAppearance: { lineStyle: DashboardtypesLineStyleDTO.dashed },
					}),
				],
			}),
			thresholds: [{ value: 500, color: '#f00', axisId: 'lat' }],
		} as DashboardtypesTimeSeriesPanelSpecDTO;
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
		expect(plot.axes?.[2].grid?.show).toBe(false);
		expect(Object.keys(plot.scales ?? {})).toStrictEqual(['x', 'y', 'y:lat']);
		expect(config.getScaleFormats()).toMatchObject({
			y: { unit: 'reqps' },
			'y:lat': { unit: 'ms' },
		});
		expect(config.series[1].props.lineStyle).toBe(LineStyle.Dashed);
		expect(config.series[0].props.lineStyle).toBe(LineStyle.Solid);
	});

	it('titles each labelled axis, with the secondary decimals on its ticks', () => {
		const build = (
			secondary: DashboardtypesSecondaryAxisDTO[],
		): UPlotConfigBuilder =>
			buildTimeSeriesConfig({
				panelId: 'p1',
				spec: {
					axes: axesOf({ label: 'Traffic', secondary }),
				} as DashboardtypesTimeSeriesPanelSpecDTO,
				builderQueries: [],
				series: [series[0], { ...series[0], queryName: 'B', legend: 'B' }],
				isDarkMode: false,
				timezone: UTC_TIMEZONE,
				panelMode: PanelMode.DASHBOARD_VIEW,
			});

		const alone = build([]);
		expect(alone.getScaleFormats().y.label).toBe('Traffic');

		const paired = build([
			secondaryAxisOf({
				id: 'lat',
				label: 'Latency',
				decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_3,
				series: ['B'],
			}),
		]);
		expect(
			Object.values(paired.getScaleFormats()).map(({ label }) => label),
		).toStrictEqual(['Traffic', 'Latency']);
		const ticks = paired.getConfig().axes?.[2].values as (
			self: uPlot | null,
			splits: number[],
		) => string[];
		expect(ticks(null, [1.23456])).toStrictEqual(['1.234']);
	});

	it.each([
		{ secondaryKeys: ['B'], strokeType: 'string' },
		{ secondaryKeys: ['B', 'C'], strokeType: 'function' },
	])(
		'lets axes dim on focus only past two: $secondaryKeys',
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

	it('hands the gridlines to the secondary axis when every series sits on it', () => {
		const spec = {
			axes: axesOf({
				secondary: [secondaryAxisOf({ id: 'lat', unit: 'ms', series: ['A'] })],
			}),
		} as DashboardtypesTimeSeriesPanelSpecDTO;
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
		expect(plot.axes?.[1].grid?.show).toBe(false);
		expect(plot.axes?.[2].grid?.show).toBe(true);
	});

	it('reserves the same margin on every same-side axis that has another outside it', () => {
		const spec = {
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
		} as DashboardtypesTimeSeriesPanelSpecDTO;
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
		const fakeInstance: Partial<uPlot> = {
			axes: (plot.axes ?? []).map(({ font: _font, ...axis }) => axis),
		};
		const widths = (plot.axes ?? []).slice(1).map((axis, index) => {
			const size =
				typeof axis.size === 'function'
					? axis.size(fakeInstance as uPlot, ['1'], index + 1, 0)
					: (axis.size ?? 0);
			return size + (axis.labelSize ?? 0);
		});
		const [primary, titled, outermost] = widths;

		expect(primary).toBe(outermost + 8);
		// The title's own 19px band, then the same margin.
		expect(titled).toBe(outermost + 19 + 8);
	});
});
