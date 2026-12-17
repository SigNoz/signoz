import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import dayjs from 'dayjs';
import { formatTimestampOmittingTodaysDate } from 'utils/timeUtils';

/** The interval a point covers: up to the next point, or one step past the last. */
export function resolveTooltipWindow(
	timestamps: ArrayLike<number>,
	index: number,
): { start: number; end: number | null } | null {
	const start = timestamps[index];
	if (start == null) {
		return null;
	}
	const next = timestamps[index + 1];
	if (next != null) {
		return { start, end: next };
	}
	const previous = timestamps[index - 1];
	return { start, end: previous == null ? null : start + (start - previous) };
}

/**
 * `11:50:00 – 11:51:59`: the window's last second, so two neighbours never share an
 * edge. The start drops today's date; the end repeats a date only across midnight.
 */
export function formatTooltipWindow(
	start: number,
	end: number | null,
	timezone: string,
	dateFormat?: string,
): string {
	const startText = formatTimestampOmittingTodaysDate(
		start * 1000,
		timezone,
		dateFormat,
	);
	if (end == null) {
		return startText;
	}
	const last = dayjs((end - 1) * 1000).tz(timezone);
	const endText = last.isSame(dayjs(start * 1000).tz(timezone), 'day')
		? last.format(DATE_TIME_FORMATS.TIME_SECONDS)
		: last.format(DATE_TIME_FORMATS.MONTH_DATETIME_SECONDS);
	return `${startText} – ${endText}`;
}
