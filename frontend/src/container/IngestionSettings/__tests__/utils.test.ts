import { SIGNALS_CONFIG } from '../constants';
import type { LimitWindowValues } from '../types';
import { toLimitConfig, toLimitFormValues, validateKeyName } from '../utils';

const [LOGS, , METRICS] = SIGNALS_CONFIG;
const GIB = 1073741824;

const OFF: LimitWindowValues = {
	enabled: false,
	size: 5,
	count: 5,
	countUnit: 'million',
};
const ON: LimitWindowValues = { ...OFF, enabled: true };

describe('toLimitConfig', () => {
	it('sends sizes in bytes for a size signal', () => {
		expect(
			toLimitConfig({ day: { ...ON, size: 1.5 }, second: ON }, LOGS),
		).toStrictEqual({ day: { size: 1.5 * GIB }, second: { size: 5 * GIB } });
	});

	it.each([
		['thousand' as const, 5000],
		['million' as const, 5000000],
		['billion' as const, 5000000000],
	])('sends the sample count for a count in %s', (countUnit, count) => {
		expect(
			toLimitConfig({ day: { ...ON, countUnit }, second: OFF }, METRICS),
		).toStrictEqual({ day: { count } });
	});

	it('leaves out a window that is off', () => {
		expect(toLimitConfig({ day: OFF, second: ON }, LOGS)).toStrictEqual({
			second: { size: 5 * GIB },
		});
		expect(toLimitConfig({ day: OFF, second: OFF }, LOGS)).toStrictEqual({});
	});

	it('sends 0 for a window that is on with an empty field', () => {
		const empty = { ...ON, size: null, count: null };
		expect(toLimitConfig({ day: empty, second: OFF }, LOGS)).toStrictEqual({
			day: { size: 0 },
		});
		expect(toLimitConfig({ day: empty, second: OFF }, METRICS)).toStrictEqual({
			day: { count: 0 },
		});
	});
});

describe('toLimitFormValues', () => {
	it('reads a saved config, null windows being off', () => {
		expect(
			toLimitFormValues({
				day: { size: 2 * GIB, count: null },
				second: { size: null, count: null },
			}),
		).toStrictEqual({
			day: { enabled: true, size: 2, count: 0, countUnit: 'million' },
			second: { enabled: false, size: 0, count: 0, countUnit: 'million' },
		});
	});

	it('picks the unit of a saved count', () => {
		expect(toLimitFormValues({ day: { count: 2000 } }).day).toStrictEqual({
			enabled: true,
			size: 0,
			count: 2,
			countUnit: 'thousand',
		});
	});
});

describe('validateKeyName', () => {
	it.each([
		['', 'Please enter Name'],
		['short', 'Name must be at least 6 characters'],
		['long-enough', true],
	])('checks %p', (name, result) => {
		expect(validateKeyName(name)).toBe(result);
	});
});
