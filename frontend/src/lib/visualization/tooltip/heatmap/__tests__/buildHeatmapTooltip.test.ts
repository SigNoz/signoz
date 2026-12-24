import { createTestPlot } from 'lib/uPlotV2/__tests__/fixtures/testPlot';
import { resolveHeatmapYAxis } from 'lib/uPlotV2/plugins/HeatmapPlugin/geometry';
import {
	HeatmapAxisScale,
	HeatmapSeries,
} from 'lib/uPlotV2/plugins/HeatmapPlugin/types';
import type uPlot from 'uplot';

import type { TooltipModel } from '../../types';

import {
	buildBucketRows,
	buildHeatmapTooltip,
	formatColumnRange,
	type HeatmapTooltipArgs,
} from '../buildHeatmapTooltip';

const TIMEZONE = 'UTC';
/** 2026-09-02T05:30:00Z. */
const START = 1_788_327_000;

describe('formatColumnRange', () => {
	it('dates the column once while it stays inside a day, and twice across days', () => {
		expect(
			formatColumnRange({ start: START, step: 9 * 3600, timezone: TIMEZONE }),
		).toBe('09/02 05:30 → 14:30');
		expect(
			formatColumnRange({ start: START, step: 2 * 86_400, timezone: TIMEZONE }),
		).toBe('09/02 05:30 → 09/04 05:30');
	});

	it('adds seconds for a sub-minute column, and reads the day in the panel timezone', () => {
		expect(
			formatColumnRange({ start: START, step: 30, timezone: TIMEZONE }),
		).toBe('09/02 05:30:00 → 05:30:30');
		expect(
			formatColumnRange({
				start: START,
				step: 9 * 3600,
				timezone: 'America/Los_Angeles',
			}),
		).toBe('09/01 22:30 → 09/02 07:30');
	});
});

describe('buildBucketRows', () => {
	it('identifies a row by its place on the axis, which its label cannot', () => {
		/** Two decimals round every one of these to `0.06 ms` or `0.07 ms`. */
		const closeBounds = [
			0.05731275270029195, 0.059850205043660856, 0.0625, 0.06526711140171336,
			0.0681567332915786,
		];
		const yAxis = resolveHeatmapYAxis(closeBounds, HeatmapAxisScale.Log);
		const rows = buildBucketRows({
			counts: yAxis.rows.map((_, row) => [row]),
			yAxis,
			row: 3,
			column: 0,
			yAxisUnit: 'ms',
			decimalPrecision: 2,
		});

		expect(new Set(rows.map((row) => row.label)).size).toBeLessThan(rows.length);
		expect(rows.map((row) => row.id)).toStrictEqual([
			'bucket-5',
			'bucket-4',
			'bucket-3',
			'bucket-2',
			'bucket-1',
		]);
		expect(rows.map((row) => row.value)).toStrictEqual(['5', '4', '3', '2', '1']);
		expect(rows.map((row) => row.active)).toStrictEqual([
			false,
			false,
			true,
			false,
			false,
		]);
	});
});

describe('buildHeatmapTooltip', () => {
	const BOUNDS = [100, 500, 1000, 2500];
	const Y_AXIS = resolveHeatmapYAxis(BOUNDS, HeatmapAxisScale.Log);
	const TIMESTAMPS = [1_700_000_000, 1_700_000_300];
	const STEP = 300;
	const PLOT_SIZE = 500;
	const ROW_COUNT = BOUNDS.length + 1;
	/** Row 2 is the 500ms–1s bucket. */
	const HOVERED_ROW = 2;

	const seriesFor = (
		group: string,
		countsAtHoveredRow: [number, number],
	): HeatmapSeries => ({
		label: `{service.name="${group}"}`,
		points: TIMESTAMPS.map((timestamp, column) => ({
			timestamp,
			counts: Array.from({ length: ROW_COUNT }, (_, row) =>
				row === HOVERED_ROW ? countsAtHoveredRow[column] : row * 10,
			),
		})),
	});
	const GROUPED = [
		seriesFor('checkout', [355, 300]),
		seriesFor('frontend', [86, 80]),
		seriesFor('cart', [14, 10]),
		seriesFor('payments', [0, 0]),
	];
	// Totals bottom-up: 10 / 269 / 455 / 92 / 2.
	const ROW_TOTALS = [10, 269, 455, 92, 2];

	function plot(cursor?: { left: number; top: number }): uPlot {
		const xSpan = TIMESTAMPS[TIMESTAMPS.length - 1] + STEP - TIMESTAMPS[0];
		const ySpan = Y_AXIS.max - Y_AXIS.min;
		const rowMid =
			(Y_AXIS.edges[HOVERED_ROW] + Y_AXIS.edges[HOVERED_ROW + 1]) / 2;
		const top = PLOT_SIZE * (1 - (rowMid - Y_AXIS.min) / ySpan);
		return createTestPlot({
			data: [
				TIMESTAMPS,
				...Array.from({ length: ROW_COUNT }, (_, row) => [
					ROW_TOTALS[row],
					ROW_TOTALS[row],
				]),
			],
			cursor: cursor ?? { left: PLOT_SIZE * 0.25, top },
			posToVal: (pos: number, scaleKey: string): number =>
				scaleKey === 'x'
					? TIMESTAMPS[0] + (pos / PLOT_SIZE) * xSpan
					: Y_AXIS.min + ((PLOT_SIZE - pos) / PLOT_SIZE) * ySpan,
		});
	}

	const build = (
		overrides: Partial<HeatmapTooltipArgs> = {},
	): TooltipModel | null =>
		buildHeatmapTooltip({
			uPlotInstance: plot(),
			yAxis: Y_AXIS,
			step: STEP,
			series: GROUPED,
			visibleGroups: GROUPED.map((entry) => entry.label),
			groupColor: '#fcfdbf',
			yAxisUnit: 'ms',
			timezone: TIMEZONE,
			...overrides,
		});

	it('names the column span, the bucket and its count, and what the grid measures', () => {
		const model = build({ bucketLabel: 'Traces · duration_nano' });

		expect(model?.header?.title).toMatch(
			/^\d{2}\/\d{2} \d{2}:\d{2} → \d{2}:\d{2}$/,
		);
		expect(model?.header?.subtitle).toBe('Traces · duration_nano');
		expect(model?.summary).toStrictEqual({ label: '500 ms – 1 s', value: '455' });
		expect(build()?.header?.subtitle).toBeUndefined();
		expect(build({ uPlotInstance: plot({ left: -10, top: -10 }) })).toBeNull();
	});

	it('breaks a cell summed across groups down by contribution, largest first, zeros included', () => {
		const section = build()?.sections[0];

		expect(section?.id).toBe('contribution');
		expect(section?.columns).toStrictEqual(['Group', 'Contribution']);
		expect(
			section?.rows.map((row) => [row.label, row.value, row.extra]),
		).toStrictEqual([
			['{service.name="checkout"}', '355', '78%'],
			['{service.name="frontend"}', '86', '19%'],
			['{service.name="cart"}', '14', '3%'],
			['{service.name="payments"}', '0', '0%'],
		]);
		expect(build()?.header?.filter).toBeUndefined();
	});

	it('with one group enabled, names the filter and returns to the neighbouring buckets', () => {
		const model = build({ visibleGroups: ['{service.name="checkout"}'] });

		expect(model?.header?.filter).toStrictEqual({
			label: '{service.name="checkout"}',
			color: '#fcfdbf',
		});
		expect(model?.sections[0]?.id).toBe('buckets');
	});

	it('for a single series shows the neighbouring buckets highest first, the hovered one marked', () => {
		const model = build({
			series: [{ label: '', points: GROUPED[0].points }],
			visibleGroups: [''],
		});
		const rows = model?.sections[0]?.rows ?? [];

		expect(rows).toHaveLength(5);
		expect(rows[0].label).toContain('> 2.5 s');
		expect(rows[2].label).toContain('500 ms – 1 s');
		expect(rows[4].label).toContain('≤ 100 ms');
		expect(
			rows.filter((row) => row.active).map((row) => row.label),
		).toStrictEqual(['500 ms – 1 s']);
	});
});
