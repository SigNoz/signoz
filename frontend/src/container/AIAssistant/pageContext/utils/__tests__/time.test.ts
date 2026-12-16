import { DEFAULT_TIME_RANGE } from 'container/TopNav/DateTimeSelectionV2/constants';
import { createCustomTimeRange } from 'store/globalTime';

import { toPageTime } from '../time';

const NOW_MS = 1795950000000;
const HOUR_MS = 60 * 60 * 1000;

describe('context time', () => {
	beforeEach(() => {
		jest.useFakeTimers({ now: NOW_MS });
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('recomputes a relative range at Send and labels it with its preset', () => {
		expect(toPageTime('1h')).toStrictEqual({
			mode: 'range',
			startMs: NOW_MS - HOUR_MS,
			endMs: NOW_MS,
			preset: '1h',
		});
	});

	it('sends the default picker range as the last 30 minutes', () => {
		expect(toPageTime(DEFAULT_TIME_RANGE)).toStrictEqual({
			mode: 'range',
			startMs: NOW_MS - 30 * 60 * 1000,
			endMs: NOW_MS,
			preset: '30m',
		});
	});

	it('sends a custom range as stored, in whole milliseconds and without a preset', () => {
		expect(
			toPageTime(
				createCustomTimeRange(
					(NOW_MS - HOUR_MS) * 1e6 + 600_000,
					NOW_MS * 1e6 + 400_000,
				),
			),
		).toStrictEqual({
			mode: 'range',
			startMs: NOW_MS - HOUR_MS + 1,
			endMs: NOW_MS,
		});
	});

	it('sends no time for a range it cannot read or that does not end after it starts', () => {
		expect(
			toPageTime(createCustomTimeRange(NOW_MS * 1e6, NOW_MS * 1e6)),
		).toBeNull();
		expect(toPageTime('x||_||y')).toBeNull();
		expect(toPageTime('custom')).toBeNull();
	});
});
