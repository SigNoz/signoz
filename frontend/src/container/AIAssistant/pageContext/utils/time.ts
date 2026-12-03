import type { TimeRangeDTO } from '@signozhq/noz-client';
import GetMinMax, { isValidShortHandDateTimeFormat } from 'lib/getMinMax';
import { parseCustomTimeRange } from 'store/globalTime';
import { nanoToMilli } from 'utils/timeUtils';

/**
 * A time store's `selectedTime` at Send: a shorthand (`30m`) is recomputed
 * from now and keeps its label; a custom `<minNs>||_||<maxNs>` keeps its bounds.
 */
export function toPageTime(selectedTime: string): TimeRangeDTO | null {
	const isRelative = isValidShortHandDateTimeFormat(selectedTime);
	const range = isRelative
		? GetMinMax(selectedTime)
		: parseCustomTimeRange(selectedTime);
	if (!range) {
		return null;
	}
	// Whole milliseconds; a fraction cuts the page.
	const startMs = Math.round(nanoToMilli(range.minTime));
	const endMs = Math.round(nanoToMilli(range.maxTime));
	if (!(startMs < endMs)) {
		return null;
	}
	return isRelative
		? { mode: 'range', startMs, endMs, preset: selectedTime }
		: { mode: 'range', startMs, endMs };
}
