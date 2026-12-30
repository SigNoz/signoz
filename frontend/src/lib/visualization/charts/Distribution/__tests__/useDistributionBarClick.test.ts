import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import { renderHook } from 'tests/test-utils';

import { groupIntoOther } from '../topGroups';
import {
	DistributionHitKind,
	type DistributionSeries,
	type UseDistributionBarClickArgs,
} from '../types';
import { useDistributionBarClick } from '../useDistributionBarClick';

// `a` is drawn first; `b` and `c` sum into Other, drawn second.
const series: DistributionSeries[] = [
	{ label: 'a', counts: [0, 5, 0, 0] },
	{ label: 'b', counts: [0, 2, 0, 0] },
	{ label: 'c', counts: [0, 1, 0, 0] },
];
const colors = ['#a', '#b', '#c'];
const drawn = groupIntoOther({
	labels: series.map(({ label }) => label),
	counts: series.map(({ counts }) => counts),
	colors,
	visible: [true, true, true],
	maxGroups: 2,
	otherColor: '#999',
});
/** A click the chart resolved to `drawnIndex` in bucket 1. */
const clickOn = (drawnIndex: number | null): ChartClickData => ({
	hit: {
		kind: DistributionHitKind.Bar,
		key: `bar:1:${drawnIndex ?? 'none'}`,
		data: { bucket: 1, series: drawnIndex },
	},
	xValue: 1.5,
	yValue: 0,
	focusedSeries: null,
	clickedDataTimestamp: 0,
	mouseX: 0,
	mouseY: 0,
	absoluteMouseX: 40,
	absoluteMouseY: 60,
});

describe('useDistributionBarClick', () => {
	it('pins on a click over Other, and only there', () => {
		const { result } = renderHook(() =>
			useDistributionBarClick({ drawn, series, colors }),
		);

		expect(result.current.shouldPinOnClick?.(clickOn(1))).toBe(true);
		expect(result.current.shouldPinOnClick?.(clickOn(0))).toBe(false);
		expect(result.current.shouldPinOnClick?.(clickOn(null))).toBe(false);
	});

	it('drills into a drawn group, never into Other', () => {
		const onBarClick = jest.fn() as jest.MockedFunction<
			NonNullable<UseDistributionBarClickArgs['onBarClick']>
		>;
		const { result } = renderHook(() =>
			useDistributionBarClick({
				drawn,
				series,
				colors,
				onBarClick,
			}),
		);

		result.current.onClick?.(clickOn(1));
		result.current.onClick?.(clickOn(0));

		expect(onBarClick).toHaveBeenCalledTimes(1);
		expect(onBarClick).toHaveBeenCalledWith({
			series: series[0],
			color: '#a',
			coordinates: { x: 40, y: 60 },
		});
	});

	it('pins nothing when no group is summed into Other', () => {
		const { result } = renderHook(() =>
			useDistributionBarClick({
				drawn: { ...drawn, otherSourceIndexes: [] },
				series,
				colors,
			}),
		);

		expect(result.current.shouldPinOnClick).toBeUndefined();
	});

	it('drills into a group picked out of Other, with its own colour', () => {
		const onBarClick = jest.fn() as jest.MockedFunction<
			NonNullable<UseDistributionBarClickArgs['onBarClick']>
		>;
		const { result } = renderHook(() =>
			useDistributionBarClick({
				drawn,
				series,
				colors,
				onBarClick,
			}),
		);

		result.current.onOtherMemberClick?.(2, { x: 5, y: 6 });

		expect(onBarClick).toHaveBeenCalledWith({
			series: series[2],
			color: '#c',
			coordinates: { x: 5, y: 6 },
		});
	});
});
