import { useMemo } from 'react';
import {
	useAppSelectedTime,
	useAppTimeRange,
} from 'store/globalTime/appTimeHooks';

import { timeParamsFromGlobalTime } from 'utils/timeUrlParams';

/** Active time window as a query string (no leading `?`), or `''` when unset. */
export function useTimeSearchParams(): string {
	const { minTime, maxTime } = useAppTimeRange();
	const selectedTime = useAppSelectedTime();

	return useMemo(
		() => timeParamsFromGlobalTime({ selectedTime, minTime, maxTime }).toString(),
		[selectedTime, minTime, maxTime],
	);
}
