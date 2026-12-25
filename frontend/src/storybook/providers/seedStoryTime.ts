import { defaultGlobalTimeStore } from 'store/globalTime/globalTimeStore';
import { AppTime, GlobalTimeSelectedTime } from 'store/globalTime/types';
import { createCustomTimeRange } from 'store/globalTime/utils';

/** Resets the time store for a story, so the range of the one before does not leak. */
export function seedStoryTime(appTime?: AppTime): void {
	const initial = defaultGlobalTimeStore.getInitialState();
	if (!appTime) {
		defaultGlobalTimeStore.setState(initial, true);
		return;
	}

	const { minTime, maxTime, selectedTime } = appTime;
	const minMax = { minTime, maxTime };
	defaultGlobalTimeStore.setState(
		{
			...initial,
			selectedTime:
				selectedTime === 'custom'
					? createCustomTimeRange(minTime, maxTime)
					: (selectedTime as GlobalTimeSelectedTime),
			appliedMinMax: minMax,
			lastComputedMinMax: minMax,
			loading: false,
		},
		true,
	);
}
