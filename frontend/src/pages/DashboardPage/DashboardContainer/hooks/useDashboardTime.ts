// eslint-disable-next-line no-restricted-imports -- global time still lives in redux
import { useSelector } from 'react-redux';
import { useGlobalTime, useGlobalTimeStoreApi } from 'store/globalTime';
import {
	defaultGlobalTimeStore,
	type GlobalTimeStoreApi,
} from 'store/globalTime/globalTimeStore';
import type { AppState } from 'store/reducers';
import type { GlobalReducer } from 'types/reducer/globalTime';

/** The time store of the `GlobalTimeProvider` the dashboard is mounted in; null on the page's own time. */
export function useHostTimeStore(): GlobalTimeStoreApi | null {
	const store = useGlobalTimeStoreApi();
	return store === defaultGlobalTimeStore ? null : store;
}

export interface UseDashboardTimeReturn {
	/** Epoch nanoseconds. */
	minTime: number;
	/** Epoch nanoseconds. */
	maxTime: number;
	selectedTime: string;
	isAutoRefreshDisabled: boolean;
}

/** The window the panels run over: the host's `GlobalTimeProvider` when there is one, else the page's. */
export function useDashboardTime(): UseDashboardTimeReturn {
	const hostStore = useHostTimeStore();
	const pageTime = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);
	const hostWindow = useGlobalTime((state) =>
		hostStore ? state.lastComputedMinMax : null,
	);
	const hostSelectedTime = useGlobalTime((state) =>
		hostStore ? state.selectedTime : null,
	);
	const isHostRefreshing = useGlobalTime((state) =>
		hostStore ? state.isRefreshEnabled : false,
	);

	if (hostWindow && hostSelectedTime) {
		return {
			minTime: hostWindow.minTime,
			maxTime: hostWindow.maxTime,
			selectedTime: hostSelectedTime,
			isAutoRefreshDisabled: !isHostRefreshing,
		};
	}
	return pageTime;
}
