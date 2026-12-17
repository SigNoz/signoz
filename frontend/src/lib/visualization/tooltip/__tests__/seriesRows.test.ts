import { getToolTipValue } from 'components/Graph/yAxisConfig';
import { SyncTooltipFilterMode } from 'lib/uPlotV2/interaction/types';
import uPlot, { AlignedData, Series } from 'uplot';

import {
	buildSeriesRows,
	FALLBACK_SERIES_COLOR,
	getTooltipBaseValue,
	resolveSeriesColor,
} from '../seriesRows';

jest.mock('components/Graph/yAxisConfig', () => ({
	getToolTipValue: jest.fn((value: number | string) => `formatted-${value}`),
}));

const plotWith = (data: AlignedData, series: Series[]): uPlot =>
	({ data, series, cursor: { idx: 0 } }) as unknown as uPlot;

const SERIES: Series[] = [
	{ label: 'x', show: true } as Series,
	{ label: 'A', show: true, stroke: '#ff0000' } as Series,
	{
		label: 'B',
		show: true,
		stroke: (_u: uPlot, idx: number): string => `color-${idx}`,
	} as Series,
	{ label: 'C', show: false, stroke: '#00ff00' } as Series,
];

describe('resolveSeriesColor', () => {
	it('returns a string stroke, calls a function stroke, and falls back', () => {
		const u = plotWith([], []);
		expect(resolveSeriesColor('#abc', u, 1)).toBe('#abc');
		expect(resolveSeriesColor(() => '#def', u, 1)).toBe('#def');
		expect(resolveSeriesColor(undefined, u, 1)).toBe(FALLBACK_SERIES_COLOR);
	});
});

describe('getTooltipBaseValue', () => {
	it('prefers the pre-stack value, else subtracts the next visible stacked series', () => {
		const data: AlignedData = [[0], [60], [30], [10]];
		const series = [
			{},
			{ show: true },
			{ show: false },
			{ show: true },
		] as Series[];

		expect(
			getTooltipBaseValue({
				data,
				unstackedData: [[0], [25]],
				index: 1,
				dataIndex: 0,
			}),
		).toBe(25);
		expect(
			getTooltipBaseValue({
				data,
				index: 1,
				dataIndex: 0,
				isStackedBarChart: true,
				series,
			}),
		).toBe(50);
		expect(
			getTooltipBaseValue({
				data,
				index: 3,
				dataIndex: 0,
				isStackedBarChart: true,
				series,
			}),
		).toBe(10);
		expect(
			getTooltipBaseValue({ data: [[0], [null]], index: 1, dataIndex: 0 }),
		).toBeNull();
	});
});

describe('buildSeriesRows', () => {
	beforeEach(() => {
		(getToolTipValue as jest.Mock).mockClear();
	});

	it('lists the shown series largest first, marks the active one and skips hidden ones', () => {
		const rows = buildSeriesRows({
			u: plotWith([[0], [10], [20], [30]], SERIES),
			dataIndexes: [null, 0, 0, 0],
			activeSeriesIndex: 2,
			yAxisUnit: 'ms',
		});

		expect(rows).toStrictEqual([
			{
				id: 'series-2',
				label: 'B',
				value: 'formatted-20',
				color: 'color-2',
				seriesIndex: 2,
				active: true,
			},
			{
				id: 'series-1',
				label: 'A',
				value: 'formatted-10',
				color: '#ff0000',
				seriesIndex: 1,
				active: false,
			},
		]);
	});

	it('skips a series with no index or a non-finite value', () => {
		const rows = buildSeriesRows({
			u: plotWith([[0], [42], [Infinity]], SERIES.slice(0, 3)),
			dataIndexes: [null, 0, null],
			activeSeriesIndex: 1,
		});

		expect(rows.map((row) => row.label)).toStrictEqual(['A']);
	});

	it('uses the host formatter with the series and data index', () => {
		const format = jest.fn(() => '$1');
		buildSeriesRows({
			u: plotWith(
				[
					[0, 1],
					[5, 6],
				],
				SERIES.slice(0, 2),
			),
			dataIndexes: [null, 1],
			activeSeriesIndex: null,
			format,
		});

		expect(format).toHaveBeenCalledWith(6, 1, 1);
	});

	it('on a synced cursor lists only the matches, reading No Data where a match has none', () => {
		const u = plotWith([[0], [10], [null]], SERIES.slice(0, 3));

		const filtered = buildSeriesRows({
			u,
			dataIndexes: [null, 0, null],
			activeSeriesIndex: null,
			syncedSeriesIndexes: [2],
		});
		expect(filtered).toStrictEqual([
			{
				id: 'series-2',
				label: 'B',
				value: 'No Data',
				color: 'color-2',
				seriesIndex: 2,
				active: true,
			},
		]);

		// All mode lists every shown series with a value and marks the matches.
		const all = buildSeriesRows({
			u: plotWith([[0], [10], [20]], SERIES.slice(0, 3)),
			dataIndexes: [null, 0, 0],
			activeSeriesIndex: null,
			syncedSeriesIndexes: [2],
			syncFilterMode: SyncTooltipFilterMode.All,
		});
		expect(all.map((row) => [row.label, row.active])).toStrictEqual([
			['B', true],
			['A', false],
		]);
	});
});
