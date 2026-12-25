import { act } from '@testing-library/react';
import {
	defaultGlobalTimeStore,
	getAppTime,
} from 'store/globalTime/globalTimeStore';
import { AppTime, AppTimeState, ParsedTimeRange } from 'store/globalTime/types';
import { createCustomTimeRange, toTimeInterval } from 'store/globalTime/utils';

const watchers: (() => void)[] = [];

afterEach(() => {
	watchers.splice(0).forEach((stop) => stop());
	act(() => {
		defaultGlobalTimeStore.setState(
			defaultGlobalTimeStore.getInitialState(),
			true,
		);
	});
});

/** Puts the app on a time range; fields left out keep their value. Reset after each test. */
export function setAppTime({
	minTime,
	maxTime,
	selectedTime,
	loading = false,
	isAutoRefreshDisabled = false,
}: Partial<ParsedTimeRange & AppTimeState> & { selectedTime?: string }): void {
	act(() => {
		defaultGlobalTimeStore.setState((state) => {
			const minMax = {
				minTime: minTime ?? state.appliedMinMax.minTime,
				maxTime: maxTime ?? state.appliedMinMax.maxTime,
			};
			const interval = selectedTime ?? toTimeInterval(state.selectedTime);

			return {
				selectedTime:
					interval === 'custom'
						? createCustomTimeRange(minMax.minTime, minMax.maxTime)
						: (interval as typeof state.selectedTime),
				appliedMinMax: minMax,
				lastComputedMinMax: minMax,
				loading,
				isAutoRefreshDisabled,
			};
		});
	});
}

/** A mock called with the app's time each time a range is applied, the same one included. */
export function watchAppTime(): jest.Mock<void, [AppTime]> {
	const onApply = jest.fn<void, [AppTime]>();
	watchers.push(
		defaultGlobalTimeStore.subscribe((state, previous) => {
			if (state.appliedMinMax !== previous.appliedMinMax) {
				onApply(getAppTime());
			}
		}),
	);
	return onApply;
}
