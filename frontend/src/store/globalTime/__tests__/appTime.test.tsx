import { act } from '@testing-library/react';

import {
	AppTimeSnapshot,
	createAppTimeDriver,
	TimeStep,
} from './appTimeDriver';

const T0 = Date.UTC(2023, 9, 20);
const MINUTE = 60;

/** Range ending `atSec` after T0, or two offsets in seconds from T0, in ns. */
const last = (minutes: number, atSec: number): [number, number] => [
	(T0 + (atSec - minutes * MINUTE) * 1000) * 1e6,
	(T0 + atSec * 1000) * 1e6,
];

const FIXED_A: [number, number] = [T0 - 7_200_000, T0 - 3_600_000];
const FIXED_B: [number, number] = [T0 - 9_000_000, T0 - 1_800_000];
const toNano = ([start, end]: [number, number]): [number, number] => [
	start * 1e6,
	end * 1e6,
];
const customKey = (range: [number, number]): string =>
	toNano(range).join('||_||');

interface Row {
	name: string;
	at: number;
	step: TimeStep;
	expected: AppTimeSnapshot;
	/** Whether the fields the store's own readers use change on this step. */
	storeChanges: boolean;
}

const base: AppTimeSnapshot = {
	applied: last(60, 1),
	interval: '1h',
	loading: false,
	selectedTime: '1h',
	refreshInterval: 0,
	isRefreshEnabled: false,
	lastComputed: last(60, 1),
	refreshedAt: 1,
};

const rows: Row[] = [
	{
		name: 'relative range',
		at: 1,
		step: { type: 'update', interval: '1h' },
		expected: base,
		storeChanges: true,
	},
	{
		name: 'same relative range again moves only the applied range',
		at: 2,
		step: { type: 'update', interval: '1h' },
		expected: { ...base, applied: last(60, 2) },
		storeChanges: false,
	},
	{
		name: 'loading',
		at: 3,
		step: { type: 'loading' },
		expected: { ...base, applied: last(60, 2), loading: true },
		storeChanges: false,
	},
	{
		name: 'custom range',
		at: 4,
		step: { type: 'update', interval: 'custom', range: FIXED_A },
		expected: {
			...base,
			applied: toNano(FIXED_A),
			interval: 'custom',
			selectedTime: customKey(FIXED_A),
			lastComputed: toNano(FIXED_A),
			refreshedAt: 4,
		},
		storeChanges: true,
	},
	{
		name: 'same custom range again',
		at: 5,
		step: { type: 'update', interval: 'custom', range: FIXED_A },
		expected: {
			...base,
			applied: toNano(FIXED_A),
			interval: 'custom',
			selectedTime: customKey(FIXED_A),
			lastComputed: toNano(FIXED_A),
			refreshedAt: 4,
		},
		storeChanges: false,
	},
	{
		name: 'another custom range',
		at: 6,
		step: { type: 'update', interval: 'custom', range: FIXED_B },
		expected: {
			...base,
			applied: toNano(FIXED_B),
			interval: 'custom',
			selectedTime: customKey(FIXED_B),
			lastComputed: toNano(FIXED_B),
			refreshedAt: 6,
		},
		storeChanges: true,
	},
	{
		name: 'back to a relative range',
		at: 7,
		step: { type: 'update', interval: '30m' },
		expected: {
			...base,
			applied: last(30, 7),
			interval: '30m',
			selectedTime: '30m',
			lastComputed: last(30, 7),
			refreshedAt: 7,
		},
		storeChanges: true,
	},
	{
		name: 'auto refresh on keeps the applied range',
		at: 8,
		step: { type: 'autoRefresh', key: '5s' },
		expected: {
			...base,
			applied: last(30, 7),
			interval: '30m',
			selectedTime: '30m',
			refreshInterval: 5000,
			isRefreshEnabled: true,
			lastComputed: last(30, 8),
			refreshedAt: 8,
		},
		storeChanges: true,
	},
	{
		name: 'auto refresh tick moves only the applied range',
		at: 13,
		step: { type: 'update', interval: '30m' },
		expected: {
			...base,
			applied: last(30, 13),
			interval: '30m',
			selectedTime: '30m',
			refreshInterval: 5000,
			isRefreshEnabled: true,
			lastComputed: last(30, 8),
			refreshedAt: 8,
		},
		storeChanges: false,
	},
	{
		name: 'auto refresh disabled',
		at: 14,
		step: { type: 'disabled', value: true },
		expected: {
			...base,
			applied: last(30, 13),
			interval: '30m',
			selectedTime: '30m',
			lastComputed: last(30, 14),
			refreshedAt: 14,
		},
		storeChanges: true,
	},
	{
		name: 'auto refresh allowed again restores the interval',
		at: 15,
		step: { type: 'disabled', value: false },
		expected: {
			...base,
			applied: last(30, 13),
			interval: '30m',
			selectedTime: '30m',
			refreshInterval: 5000,
			isRefreshEnabled: true,
			lastComputed: last(30, 15),
			refreshedAt: 15,
		},
		storeChanges: true,
	},
	{
		name: 'custom range pauses auto refresh and keeps the interval',
		at: 16,
		step: { type: 'update', interval: 'custom', range: FIXED_A },
		expected: {
			...base,
			applied: toNano(FIXED_A),
			interval: 'custom',
			selectedTime: customKey(FIXED_A),
			refreshInterval: 5000,
			lastComputed: toNano(FIXED_A),
			refreshedAt: 16,
		},
		storeChanges: true,
	},
	{
		name: 'auto refresh off',
		at: 17,
		step: { type: 'autoRefresh', key: 'off' },
		expected: {
			...base,
			applied: toNano(FIXED_A),
			interval: 'custom',
			selectedTime: customKey(FIXED_A),
			lastComputed: toNano(FIXED_A),
			refreshedAt: 17,
		},
		storeChanges: true,
	},
	{
		name: 'a page with no saved interval',
		at: 18,
		step: { type: 'autoRefresh', key: undefined },
		expected: {
			...base,
			applied: toNano(FIXED_A),
			interval: 'custom',
			selectedTime: customKey(FIXED_A),
			lastComputed: toNano(FIXED_A),
			refreshedAt: 17,
		},
		storeChanges: false,
	},
];

describe('app time', () => {
	beforeEach(() => {
		jest.useFakeTimers();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('goes through the picker and auto refresh sequence', () => {
		jest.setSystemTime(T0);
		const driver = createAppTimeDriver(T0);

		rows.forEach(({ name, at, step, expected, storeChanges }) => {
			jest.setSystemTime(T0 + at * 1000);
			const before = driver.counts();
			act(() => driver.run(step));
			const after = driver.counts();

			expect({
				name,
				...driver.snapshot(),
				notifications: after.notifications - before.notifications,
				storeChanges: after.storeChanges - before.storeChanges,
			}).toStrictEqual({
				name,
				...expected,
				notifications: 1,
				storeChanges: storeChanges ? 1 : 0,
			});
		});

		driver.dispose();
	});
});
