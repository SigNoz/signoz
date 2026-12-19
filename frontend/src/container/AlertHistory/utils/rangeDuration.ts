const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;

const DURATION_UNITS = [
	{ ms: WEEK_MS, short: 'w', long: 'week' },
	{ ms: DAY_MS, short: 'd', long: 'day' },
	{ ms: HOUR_MS, short: 'h', long: 'hour' },
	{ ms: MINUTE_MS, short: 'm', long: 'minute' },
];

// A unit is used only when the range is within 10% of a whole number of it,
// so 10 days reads "10d", not "1w".
const WHOLE_UNIT_TOLERANCE = 0.1;

export interface RangeDuration {
	short: string;
	long: string;
}

export function getRangeDuration(
	startMs: number,
	endMs: number,
): RangeDuration | null {
	const durationMs = endMs - startMs;
	if (!Number.isFinite(durationMs) || durationMs < MINUTE_MS) {
		return null;
	}

	const unit =
		DURATION_UNITS.find(({ ms }) => {
			const count = durationMs / ms;
			const wholeCount = Math.round(count);
			return (
				wholeCount >= 1 &&
				Math.abs(count - wholeCount) / wholeCount <= WHOLE_UNIT_TOLERANCE
			);
		}) ?? DURATION_UNITS[DURATION_UNITS.length - 1];

	const count = Math.round(durationMs / unit.ms);
	return {
		short: `${count}${unit.short}`,
		long: `${count} ${unit.long}${count === 1 ? '' : 's'}`,
	};
}
