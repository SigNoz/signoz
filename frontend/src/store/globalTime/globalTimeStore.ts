import { createStore, StateCreator, StoreApi, useStore } from 'zustand';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { refreshIntervalOptions } from 'container/TopNav/AutoRefreshV2/constants';
import {
	DEFAULT_TIME_RANGE,
	getDefaultOption,
} from 'container/TopNav/DateTimeSelectionV2/constants';
import {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import GetMinMax from 'lib/getMinMax';

import {
	AppTime,
	AppTimeStore,
	GlobalTimeSelectedTime,
	GlobalTimeState,
	GlobalTimeStoreApiRef,
	GlobalTimeStore,
	ParsedTimeRange,
} from './types';
import {
	computeRounded5sMinMax,
	createCustomTimeRange,
	isCustomTimeRange,
	parseSelectedTime,
	safeParseSelectedTime,
	toTimeInterval,
} from './utils';

export type GlobalTimeStoreApi = StoreApi<GlobalTimeStore>;

export interface CreateGlobalTimeStoreOptions extends Partial<GlobalTimeState> {
	parentStore?: GlobalTimeStoreApiRef;
}

function computeIsRefreshEnabled(
	selectedTime: GlobalTimeSelectedTime,
	refreshInterval: number,
): boolean {
	if (isCustomTimeRange(selectedTime)) {
		return false;
	}
	return refreshInterval > 0;
}

function createGlobalTimeSlice(
	options?: CreateGlobalTimeStoreOptions,
): StateCreator<GlobalTimeStore> {
	const selectedTime = options?.selectedTime ?? DEFAULT_TIME_RANGE;
	const refreshInterval = options?.refreshInterval ?? 0;
	const name = options?.name;
	const parentStore = options?.parentStore;
	const minMax = safeParseSelectedTime(selectedTime);

	return (set, get) => ({
		name,
		selectedTime,
		refreshInterval,
		isRefreshEnabled: computeIsRefreshEnabled(selectedTime, refreshInterval),
		lastRefreshTimestamp: 0,
		lastComputedMinMax: minMax,
		appliedMinMax: options?.appliedMinMax ?? minMax,
		parentStore,
		shouldClearUrlParams: false,

		setSelectedTime: (
			time: GlobalTimeSelectedTime,
			newRefreshInterval?: number,
		): void => {
			const state = get();
			const interval = newRefreshInterval ?? state.refreshInterval;

			if (time === state.selectedTime && interval === state.refreshInterval) {
				return;
			}

			const computedMinMax = parseSelectedTime(time);

			set({
				selectedTime: time,
				refreshInterval: interval,
				isRefreshEnabled: computeIsRefreshEnabled(time, interval),
				lastComputedMinMax: computedMinMax,
				appliedMinMax: computedMinMax,
				lastRefreshTimestamp: Date.now(),
			});
		},

		setRefreshInterval: (interval: number): void => {
			set((state) => ({
				refreshInterval: interval,
				isRefreshEnabled: computeIsRefreshEnabled(state.selectedTime, interval),
			}));
		},

		getMinMaxTime: (): ParsedTimeRange => {
			const state = get();

			if (isCustomTimeRange(state.selectedTime)) {
				return parseSelectedTime(state.selectedTime);
			}

			if (state.isRefreshEnabled) {
				const freshMinMax = computeRounded5sMinMax(state.selectedTime);

				if (
					freshMinMax.minTime !== state.lastComputedMinMax.minTime ||
					freshMinMax.maxTime !== state.lastComputedMinMax.maxTime
				) {
					set({ lastComputedMinMax: freshMinMax, lastRefreshTimestamp: Date.now() });
				}

				return freshMinMax;
			}

			return state.lastComputedMinMax;
		},

		computeAndStoreMinMax: (): ParsedTimeRange => {
			const state = get();

			if (state.isRefreshEnabled) {
				return state.lastComputedMinMax;
			}

			const computedMinMax = parseSelectedTime(state.selectedTime);

			set({
				lastComputedMinMax: computedMinMax,
				lastRefreshTimestamp: Date.now(),
			});
			return computedMinMax;
		},

		updateRefreshTimestamp: (): void => {
			set({ lastRefreshTimestamp: Date.now() });
		},

		getAutoRefreshQueryKey: (
			selectedTime: GlobalTimeSelectedTime,
			...queryParts: unknown[]
		): unknown[] => {
			const storeName = get().name;
			if (storeName) {
				return [
					REACT_QUERY_KEY.AUTO_REFRESH_QUERY,
					storeName,
					...queryParts,
					selectedTime,
				];
			}
			return [REACT_QUERY_KEY.AUTO_REFRESH_QUERY, ...queryParts, selectedTime];
		},

		resetToParentTime: (): boolean => {
			const state = get();
			if (!state.parentStore) {
				return false;
			}

			const parentSelectedTime = state.parentStore.getState().selectedTime;
			const computedMinMax = parseSelectedTime(parentSelectedTime);

			set({
				selectedTime: parentSelectedTime,
				lastComputedMinMax: computedMinMax,
				appliedMinMax: computedMinMax,
				lastRefreshTimestamp: Date.now(),
				shouldClearUrlParams: true,
			});

			return true;
		},

		clearUrlParamsFlag: (): void => {
			set({ shouldClearUrlParams: false });
		},
	});
}

export function createGlobalTimeStore(
	options?: CreateGlobalTimeStoreOptions,
): GlobalTimeStoreApi {
	return createStore<GlobalTimeStore>(createGlobalTimeSlice(options));
}

export const defaultGlobalTimeStore = createStore<AppTimeStore>(
	(set, get, api) => ({
		...createGlobalTimeSlice({
			selectedTime: getDefaultOption(window.location.pathname),
			appliedMinMax: parseSelectedTime('15m'),
		})(set, get, api),
		loading: true,
		isAutoRefreshDisabled: false,
	}),
);

export const useGlobalTimeStore = <T = AppTimeStore>(
	selector?: (state: AppTimeStore) => T,
): T => {
	return useStore(
		defaultGlobalTimeStore,
		selector ?? ((state) => state as unknown as T),
	);
};

/**
 * Applies a range to the whole app. The same relative interval again moves the
 * range to now, which is how the refresh button and the auto refresh tick work.
 *
 * @param dateTimeRange - start and end in milliseconds, read only for `custom`
 */
export function updateTimeInterval(
	interval: Time | CustomTimeType,
	dateTimeRange: [number, number] = [0, 0],
): void {
	const minMax = GetMinMax(interval, dateTimeRange);
	const selectedTime =
		interval === 'custom'
			? createCustomTimeRange(minMax.minTime, minMax.maxTime)
			: (interval as Time);

	defaultGlobalTimeStore.setState((state) => ({
		appliedMinMax: minMax,
		loading: false,
		...(selectedTime !== state.selectedTime && {
			selectedTime,
			isRefreshEnabled: computeIsRefreshEnabled(
				selectedTime,
				state.refreshInterval,
			),
			lastComputedMinMax: minMax,
			lastRefreshTimestamp: Date.now(),
		}),
	}));
}

/** @param key - a `refreshIntervalOptions` key; anything else turns auto refresh off */
export function setAutoRefreshInterval(key: string | undefined): void {
	const option = refreshIntervalOptions.find((item) => item.key === key);

	defaultGlobalTimeStore.setState((state) => {
		const refreshInterval =
			option && !state.isAutoRefreshDisabled ? option.value : 0;
		if (refreshInterval === state.refreshInterval) {
			return state;
		}

		return {
			refreshInterval,
			isRefreshEnabled: computeIsRefreshEnabled(
				state.selectedTime,
				refreshInterval,
			),
			lastComputedMinMax: parseSelectedTime(state.selectedTime),
			lastRefreshTimestamp: Date.now(),
		};
	});
}

/** The app's range for code outside React. Components use `useAppTimeRange` and `useAppSelectedTime`. */
export function getAppTime(): AppTime {
	const { appliedMinMax, selectedTime } = defaultGlobalTimeStore.getState();
	return { ...appliedMinMax, selectedTime: toTimeInterval(selectedTime) };
}
