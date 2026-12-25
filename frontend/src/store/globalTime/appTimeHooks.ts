import { useLayoutEffect, useState } from 'react';
import { shallow } from 'zustand/shallow';

import { defaultGlobalTimeStore } from './globalTimeStore';
import { AppTime, AppTimeStore, ParsedTimeRange } from './types';
import { toTimeInterval } from './utils';

/**
 * `useStore` renders synchronously, ahead of React state set in the same tick.
 * Run Query sets the query and the time together, so that render would fetch the
 * old query for the new time. This batches the time with the rest.
 */
function useBatchedAppTime<T>(selector: (state: AppTimeStore) => T): T {
	const [value, setValue] = useState(() =>
		selector(defaultGlobalTimeStore.getState()),
	);

	useLayoutEffect(() => {
		const update = (): void =>
			setValue((current) => {
				const next = selector(defaultGlobalTimeStore.getState());
				return shallow(current, next) ? current : next;
			});

		update();
		return defaultGlobalTimeStore.subscribe(update);
	}, [selector]);

	return value;
}

const selectRange = (state: AppTimeStore): ParsedTimeRange =>
	state.appliedMinMax;

const selectSelectedTime = (state: AppTimeStore): AppTime['selectedTime'] =>
	toTimeInterval(state.selectedTime);

/** The app's range in nanoseconds, also inside a `GlobalTimeProvider`. */
export function useAppTimeRange(): ParsedTimeRange {
	return useBatchedAppTime(selectRange);
}

/** The app's relative interval or `custom`, also inside a `GlobalTimeProvider`. */
export function useAppSelectedTime(): AppTime['selectedTime'] {
	return useBatchedAppTime(selectSelectedTime);
}
