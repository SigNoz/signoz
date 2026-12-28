import { useAlertHistoryQueryParams } from 'pages/AlertDetails/hooks';
import { formatAge } from 'utils/timeUtils';

/** The selected window as a short duration, e.g. "6h" or "2d 3h". */
export function useAlertHistoryRangeLabel(): string {
	const { relativeTime, startTime, endTime } = useAlertHistoryQueryParams();

	return relativeTime || formatAge(endTime - startTime);
}
