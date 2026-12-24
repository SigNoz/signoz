import { useShallow } from 'zustand/react/shallow';

import { useGlobalTimeStore } from './globalTimeStore';
import { AppTime, ParsedTimeRange } from './types';
import { toTimeInterval } from './utils';

/** The app's range in nanoseconds, also inside a `GlobalTimeProvider`. */
export function useAppTimeRange(): ParsedTimeRange {
	return useGlobalTimeStore(useShallow((state) => state.appliedMinMax));
}

/** The app's relative interval or `custom`, also inside a `GlobalTimeProvider`. */
export function useAppSelectedTime(): AppTime['selectedTime'] {
	return useGlobalTimeStore((state) => toTimeInterval(state.selectedTime));
}
