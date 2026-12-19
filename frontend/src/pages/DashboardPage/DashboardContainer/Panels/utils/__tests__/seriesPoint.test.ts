import { HitKind } from 'lib/uPlotV2/interaction/types';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';

import { toSeriesPoint } from '../seriesPoint';

const AT_SECONDS = 1795948200;

function seriesOf(labels: Record<string, string>, value: number): PanelSeries {
	return {
		queryName: 'A',
		legend: Object.values(labels).join(', ') || 'A',
		labels,
		values: [
			{ timestamp: (AT_SECONDS - 60) * 1000, value: 1 },
			{ timestamp: AT_SECONDS * 1000, value },
		],
		kind: 'series',
		aggregation: { index: 0, alias: '' },
	};
}

function clickOn(seriesIndex: number | null, plottedValue = 0): ChartClickData {
	return {
		xValue: AT_SECONDS,
		yValue: plottedValue,
		focusedSeries:
			seriesIndex === null
				? null
				: { seriesIndex, seriesName: 'series', value: plottedValue, color: '#f00' },
		clickedDataTimestamp: AT_SECONDS,
		mouseX: 0,
		mouseY: 0,
		absoluteMouseX: 0,
		absoluteMouseY: 0,
		hit: {
			kind: HitKind.Series,
			key: `series:${seriesIndex}`,
			data: { seriesIndex },
		},
	};
}

const SERIES = [
	seriesOf({ 'service.name': 'cart' }, 100),
	seriesOf({ 'service.name': 'checkout', env: 'prod' }, 412.5),
];

describe('toSeriesPoint', () => {
	it("sends the pinned series' own value and labels, at the point's time in ms", () => {
		expect(toSeriesPoint(clickOn(2, 512.5), SERIES)).toStrictEqual({
			kind: 'series_point',
			atMs: 1795948200000,
			value: 412.5,
			series: [
				{ name: 'service.name', value: 'checkout' },
				{ name: 'env', value: 'prod' },
			],
		});
	});

	it('leaves out the labels of a series with no group-by', () => {
		expect(toSeriesPoint(clickOn(1), [seriesOf({}, 7)])).toStrictEqual({
			kind: 'series_point',
			atMs: 1795948200000,
			value: 7,
		});
	});

	it('sends no point when no series is under the cursor or it has no value there', () => {
		expect(toSeriesPoint(clickOn(null), SERIES)).toBeUndefined();
		expect(
			toSeriesPoint(clickOn(1), [{ ...SERIES[0], values: [] }]),
		).toBeUndefined();
		expect(toSeriesPoint(clickOn(1), [seriesOf({}, Number.NaN)])).toBeUndefined();
	});
});
