import {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';

import {
	defaultGlobalTimeStore,
	getAppTime,
	setAutoRefreshInterval,
	updateTimeInterval,
} from '../globalTimeStore';
import { AppTimeStore } from '../types';

export type TimeStep =
	| {
			type: 'update';
			interval: Time | CustomTimeType;
			range?: [number, number];
	  }
	| { type: 'autoRefresh'; key: string | undefined };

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

const READER_FIELDS: (keyof AppTimeStore)[] = [
	'selectedTime',
	'refreshInterval',
	'isRefreshEnabled',
	'lastComputedMinMax',
	'lastRefreshTimestamp',
];

export function createAppTimeDriver(startMs: number): AppTimeDriver {
	const counts = { notifications: 0, storeChanges: 0 };
	const dispose = defaultGlobalTimeStore.subscribe((state, previous) => {
		counts.notifications += 1;
		if (READER_FIELDS.some((field) => state[field] !== previous[field])) {
			counts.storeChanges += 1;
		}
	});

	return {
		run: (step): void => {
			if (step.type === 'update') {
				updateTimeInterval(step.interval, step.range);
				return;
			}
			setAutoRefreshInterval(step.key);
		},
		snapshot: (): AppTimeSnapshot => {
			const state = defaultGlobalTimeStore.getState();
			const { minTime, maxTime, selectedTime } = getAppTime();
			return {
				applied: [minTime, maxTime],
				interval: selectedTime,
				loading: state.loading,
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
		dispose,
	};
}
