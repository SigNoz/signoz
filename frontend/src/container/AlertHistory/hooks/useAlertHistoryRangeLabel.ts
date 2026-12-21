import { useMemo } from 'react';
import { useAlertHistoryQueryParams } from 'pages/AlertDetails/hooks';

import { getRangeDuration } from '../utils/rangeDuration';

export interface UseAlertHistoryRangeLabelReturn {
	shortLabel: string | null;
	longLabel: string | null;
}

export function useAlertHistoryRangeLabel(): UseAlertHistoryRangeLabelReturn {
	const { relativeTime, startTime, endTime } = useAlertHistoryQueryParams();

	return useMemo(() => {
		if (relativeTime) {
			return { shortLabel: relativeTime, longLabel: relativeTime };
		}
		const duration = getRangeDuration(startTime, endTime);
		return {
			shortLabel: duration?.short ?? null,
			longLabel: duration?.long ?? null,
		};
	}, [relativeTime, startTime, endTime]);
}
