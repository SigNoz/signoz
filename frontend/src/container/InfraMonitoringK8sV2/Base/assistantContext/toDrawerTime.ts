import type { TimeRangeDTO } from '@signozhq/noz-client';
import { toPageTime } from 'container/AIAssistant/pageContext/utils/time';
import { createCustomTimeRange, isCustomTimeRange } from 'store/globalTime';
import type { GlobalTimeState } from 'store/globalTime/types';

/** The window the drawer's tabs query; a relative one stays as last computed, and keeps its preset. */
export function toDrawerTime({
	selectedTime,
	lastComputedMinMax: { minTime, maxTime },
}: Pick<
	GlobalTimeState,
	'selectedTime' | 'lastComputedMinMax'
>): TimeRangeDTO | null {
	const time = toPageTime(createCustomTimeRange(minTime, maxTime));
	return time && !isCustomTimeRange(selectedTime)
		? { ...time, preset: selectedTime }
		: time;
}
