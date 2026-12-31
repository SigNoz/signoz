import dayjs, { type ConfigType } from 'dayjs';
import relativeTimePlugin from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTimePlugin);

/** "2 months ago", or `fallback` when there is no valid date. */
export function toRelativeTime(value: ConfigType, fallback = '-'): string {
	const parsed = value ? dayjs(value) : null;
	return parsed?.isValid() ? parsed.fromNow() : fallback;
}
