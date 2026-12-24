// eslint-disable-next-line no-restricted-imports
import { Provider } from 'react-redux';
import { render } from '@testing-library/react';
import { GlobalTimeStoreAdapter } from 'components/GlobalTimeStoreAdapter/GlobalTimeStoreAdapter';
import {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import store from 'store';
import { GlobalTimeLoading, UpdateTimeInterval } from 'store/actions';

import { defaultGlobalTimeStore } from '../globalTimeStore';

export type TimeStep =
	| {
			type: 'update';
			interval: Time | CustomTimeType;
			range?: [number, number];
	  }
	| { type: 'loading' }
	| { type: 'autoRefresh'; key: string | undefined }
	| { type: 'disabled'; value: boolean };

export interface AppTimeSnapshot {
	applied: [number, number];
	interval: string;
	loading: boolean;
	selectedTime: string;
	refreshInterval: number;
	isRefreshEnabled: boolean;
	lastComputed: [number, number];
	/** Seconds since the start of the test. */
	refreshedAt: number;
}

interface AppTimeDriver {
	run: (step: TimeStep) => void;
	snapshot: () => AppTimeSnapshot;
	counts: () => { notifications: number; storeChanges: number };
	dispose: () => void;
}

export function createAppTimeDriver(startMs: number): AppTimeDriver {
	const { unmount } = render(
		<Provider store={store}>
			<GlobalTimeStoreAdapter />
		</Provider>,
	);

	const counts = { notifications: 0, storeChanges: 0 };
	const unsubscribeRedux = store.subscribe(() => {
		counts.notifications += 1;
	});
	const unsubscribeStore = defaultGlobalTimeStore.subscribe(() => {
		counts.storeChanges += 1;
	});

	return {
		run: (step): void => {
			switch (step.type) {
				case 'update':
					store.dispatch(UpdateTimeInterval(step.interval, step.range) as never);
					break;
				case 'loading':
					store.dispatch(GlobalTimeLoading() as never);
					break;
				case 'autoRefresh':
					store.dispatch({
						type: 'UPDATE_AUTO_REFRESH_INTERVAL',
						payload: step.key,
					} as never);
					break;
				default:
					store.dispatch({
						type: 'UPDATE_AUTO_REFRESH_DISABLED',
						payload: step.value,
					} as never);
			}
		},
		snapshot: (): AppTimeSnapshot => {
			const { globalTime } = store.getState();
			const state = defaultGlobalTimeStore.getState();
			return {
				applied: [globalTime.minTime, globalTime.maxTime],
				interval: globalTime.selectedTime,
				loading: globalTime.loading,
				selectedTime: state.selectedTime,
				refreshInterval: state.refreshInterval,
				isRefreshEnabled: state.isRefreshEnabled,
				lastComputed: [
					state.lastComputedMinMax.minTime,
					state.lastComputedMinMax.maxTime,
				],
				refreshedAt: (state.lastRefreshTimestamp - startMs) / 1000,
			};
		},
		counts: () => ({ ...counts }),
		dispose: (): void => {
			unsubscribeRedux();
			unsubscribeStore();
			unmount();
		},
	};
}
