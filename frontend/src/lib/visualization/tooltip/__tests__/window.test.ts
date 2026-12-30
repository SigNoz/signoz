import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';

import { formatTooltipWindow, resolveTooltipWindow } from '../window';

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

describe('formatTooltipWindow', () => {
	const at = (hour: number, minute: number): number =>
		Date.UTC(2026, 0, 5, hour, minute) / 1000;

	it('ends on the last second the point covers', () => {
		expect(formatTooltipWindow(at(11, 50), at(11, 52), 'UTC')).toBe(
			'Jan 05 2026 11:50:00 – 11:51:59',
		);
		expect(formatTooltipWindow(at(11, 50), null, 'UTC')).toBe(
			'Jan 05 2026 11:50:00',
		);
	});

	it('dates the end when the window crosses midnight', () => {
		expect(formatTooltipWindow(at(23, 30), at(24, 30), 'UTC')).toBe(
			'Jan 05 2026 23:30:00 – Jan 06 2026 00:29:59',
		);
	});

	it('shows a custom format alone, without a range', () => {
		expect(
			formatTooltipWindow(
				at(0, 0),
				at(24, 0),
				'UTC',
				DATE_TIME_FORMATS.MONTH_DATE,
			),
		).toBe('Jan 5, 2026');
	});
});
