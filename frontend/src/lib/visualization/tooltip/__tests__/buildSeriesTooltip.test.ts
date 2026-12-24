import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import dayjs from 'dayjs';
import { createTestPlot } from 'lib/uPlotV2/__tests__/fixtures/testPlot';
import uPlot, { Series } from 'uplot';

import { buildSeriesTooltip } from '../buildSeriesTooltip';

jest.mock('lib/visualization/format/valueFormat', () => ({
	getToolTipValue: jest.fn((value: number | string) => String(value)),
}));

function plot(
	timestamp: number,
	series: Array<Partial<Series> & { partialTimestamps?: Set<number> }>,
	values: number[],
): uPlot {
	return createTestPlot({
		data: [[timestamp], ...values.map((value) => [value])],
		series: [
			{ label: 'x' },
			...series.map((s) => ({ show: true, stroke: '#f00', ...s })),
		],
		cursor: { idx: 0 },
	});
}

const base = {
	dataIndexes: [null, 0, 0],
	activeSeriesIndex: null,
	timezone: 'UTC',
};

describe('buildSeriesTooltip', () => {
	it('heads with the point in time, dated unless it is today, and marks a partial bucket', () => {
		const dated = buildSeriesTooltip({
			...base,
			uPlotInstance: plot(1, [{ label: 'A' }, { label: 'B' }], [1, 2]),
		});
		// A lone point has no window, so the strip names the instant.
		expect(dated.header?.title).toBe(
			dayjs(1000).tz('UTC').format(DATE_TIME_FORMATS.MONTH_DATETIME_SECONDS),
		);
		expect(dated.header?.partial).toBe(false);

		const today = dayjs().tz('UTC').startOf('hour').unix();
		const partial = buildSeriesTooltip({
			...base,
			uPlotInstance: plot(
				today,
				[{ label: 'A', partialTimestamps: new Set([today]) }, { label: 'B' }],
				[1, 2],
			),
		});
		expect(partial.header?.title).toBe(
			dayjs(today * 1000)
				.tz('UTC')
				.format(DATE_TIME_FORMATS.TIME_SECONDS),
		);
		expect(partial.header?.partial).toBe(true);
	});

	it("heads with the active series' own point when the cursor is on its gap", () => {
		const gappy = createTestPlot({
			data: [
				[100, 200, 300],
				[1, null, 3],
				[4, 5, 6],
			],
			series: [
				{ label: 'x' },
				{ label: 'A', show: true, stroke: '#f00' },
				{ label: 'B', show: true, stroke: '#0f0' },
			],
			cursor: { idx: 1 },
		});
		const titleOf = (
			activeSeriesIndex: number | null,
			cursorIdx = 1,
			dataIndexes = [null, 2, 1],
		): string | undefined => {
			gappy.cursor.idx = cursorIdx;
			return buildSeriesTooltip({
				uPlotInstance: gappy,
				dataIndexes,
				activeSeriesIndex,
				timezone: 'UTC',
			}).header?.title;
		};
		const atCursor = titleOf(null);
		const atNextPoint = titleOf(null, 2);

		expect(atNextPoint).not.toBe(atCursor);
		expect(titleOf(1)).toBe(atNextPoint);
		expect(titleOf(2)).toBe(atCursor);
	});

	it('has no header without one, and no footer hint while nothing is clickable', () => {
		const model = buildSeriesTooltip({
			...base,
			uPlotInstance: plot(1, [{ label: 'A' }, { label: 'B' }], [1, 2]),
			showHeader: false,
		});
		expect(model.header).toBeUndefined();
		expect(model.footer).toBeUndefined();
	});

	it('names the active series, which the surface floats to the top', () => {
		const two = buildSeriesTooltip({
			...base,
			uPlotInstance: plot(1, [{ label: 'A' }, { label: 'B' }], [1, 2]),
			activeSeriesIndex: 1,
		});
		expect(two.active?.label).toBe('A');
		expect(two.sections[0].rows.map((row) => row.label)).toStrictEqual([
			'B',
			'A',
		]);

		const one = buildSeriesTooltip({
			uPlotInstance: plot(1, [{ label: 'A' }], [1]),
			dataIndexes: [null, 0],
			activeSeriesIndex: 1,
			timezone: 'UTC',
		});
		expect(one.active?.label).toBe('A');
		expect(one.sections[0].rows.map((row) => row.label)).toStrictEqual(['A']);
	});
});
