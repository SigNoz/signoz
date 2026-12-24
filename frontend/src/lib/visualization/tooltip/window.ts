import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import dayjs from 'dayjs';
import { formatTimestampOmittingTodaysDate } from 'utils/timeUtils';

/** The interval a point covers: one step, taken as the distance to its nearer
 *  neighbour, so a point inserted to break the line across missing data never
 *  stretches the window over the gap. Null end for a lone point. */
export function resolveTooltipWindow(
	timestamps: ArrayLike<number>,
	index: number,
): { start: number; end: number | null } | null {
	const start = timestamps[index];
	if (start == null) {
		return null;
	}
	const next = timestamps[index + 1];
	const previous = timestamps[index - 1];
	const step = Math.min(
		next == null ? Infinity : next - start,
		previous == null ? Infinity : start - previous,
	);
	return { start, end: Number.isFinite(step) ? start + step : null };
}

/**
 * `11:50:00 – 11:51:59`: the window's last second, so two neighbours never share an
 * edge. The start drops today's date; the end repeats a date only across midnight.
 * A `dateFormat` names the point itself, such as a day, so it shows no range.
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
	if (end == null || dateFormat) {
		return startText;
	}
	const last = dayjs((end - 1) * 1000).tz(timezone);
	const endText = last.isSame(dayjs(start * 1000).tz(timezone), 'day')
		? last.format(DATE_TIME_FORMATS.TIME_SECONDS)
		: last.format(DATE_TIME_FORMATS.MONTH_DATETIME_SECONDS);
	return `${startText} – ${endText}`;
}
