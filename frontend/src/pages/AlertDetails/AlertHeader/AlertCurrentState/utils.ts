import dayjs from 'dayjs';
import relativeTimePlugin from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTimePlugin);

export function formatLastFired(unixMilli: number): string {
	return dayjs(unixMilli).fromNow();
}
