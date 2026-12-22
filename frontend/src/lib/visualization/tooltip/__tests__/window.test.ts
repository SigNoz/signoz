import { resolveTooltipWindow } from '../window';

describe('resolveTooltipWindow', () => {
	it('covers one step up to the next point, and one step past the last', () => {
		const timestamps = [0, 60, 120];
		expect(resolveTooltipWindow(timestamps, 0)).toStrictEqual({
			start: 0,
			end: 60,
		});
		expect(resolveTooltipWindow(timestamps, 2)).toStrictEqual({
			start: 120,
			end: 180,
		});
	});

	it('stops at one step before a gap-break point instead of spanning the gap', () => {
		// 330 is the point uPlot's spanGaps inserts between 60 and 600.
		const timestamps = [0, 60, 330, 600, 660];
		expect(resolveTooltipWindow(timestamps, 1)).toStrictEqual({
			start: 60,
			end: 120,
		});
		expect(resolveTooltipWindow(timestamps, 3)).toStrictEqual({
			start: 600,
			end: 660,
		});
	});

	it('has no end for a lone point and no window off the data', () => {
		expect(resolveTooltipWindow([5], 0)).toStrictEqual({ start: 5, end: null });
		expect(resolveTooltipWindow([5], 3)).toBeNull();
	});
});
