import { useMemo } from 'react';
import { useIsNotificationTemplateEnabled } from 'hooks/alerts/useIsNotificationTemplateEnabled';
import { useAlertHistoryQueryParams } from 'pages/AlertDetails/hooks';

import { getRangeDuration } from '../utils/rangeDuration';

export interface UseAlertHistoryRangeLabelReturn {
	shortLabel: string | null;
	longLabel: string | null;
}

export function useAlertHistoryRangeLabel(): UseAlertHistoryRangeLabelReturn {
	const { relativeTime, startTime, endTime } = useAlertHistoryQueryParams();
	const isCustomRangeLabelEnabled = useIsNotificationTemplateEnabled();

	return useMemo(() => {
		if (relativeTime || !isCustomRangeLabelEnabled) {
			return { shortLabel: relativeTime, longLabel: relativeTime };
		}
		const duration = getRangeDuration(startTime, endTime);
		return {
			shortLabel: duration?.short ?? null,
			longLabel: duration?.long ?? null,
		};
	}, [relativeTime, isCustomRangeLabelEnabled, startTime, endTime]);
}
