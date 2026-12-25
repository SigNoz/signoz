import { intervalToSeconds, isValidTimeSpan, secondsToHms } from 'lib/timeSpan';

import { buildFormats } from '../formats';
import { formattedValueToString, getValueFormat } from '../getValueFormat';
// Recorded from @grafana/data 11.6.15
import fixture from './grafanaFixture.json';
import {
	CUSTOM_IDS,
	DATE_SAMPLES,
	NOW,
	NUMBER_SAMPLES,
	TIME_SPANS,
} from './samples';

const units: Record<string, string[]> = fixture.units;

describe('getValueFormat', () => {
	beforeAll(() => {
		jest.useFakeTimers().setSystemTime(NOW);
	});

	afterAll(() => {
		jest.useRealTimers();
	});

	it('knows every recorded unit id', () => {
		expect([...Object.keys(buildFormats()), ...CUSTOM_IDS].sort()).toStrictEqual(
			Object.keys(units).sort(),
		);
	});

	it('formats every unit like Grafana did', () => {
		const actual = Object.fromEntries(
			Object.keys(units).map((id) => [
				id,
				(/^(date|time:)/.test(id) ? DATE_SAMPLES : NUMBER_SAMPLES).map(([v, d]) =>
					// Node 22 puts a narrow space before AM and PM, newer versions a plain one.
					formattedValueToString(getValueFormat(id)(v, d)).replace(/\u202f/g, ' '),
				),
			]),
		);

		expect(actual).toStrictEqual(units);
	});

	it('reads time spans like Grafana did', () => {
		const actual = TIME_SPANS.map((span) => {
			let seconds: number | string;
			try {
				seconds = intervalToSeconds(span);
			} catch {
				seconds = 'throws';
			}
			return [span, isValidTimeSpan(span), seconds];
		});

		// JSON has no NaN
		expect(JSON.parse(JSON.stringify(actual))).toStrictEqual(fixture.timeSpans);
	});

	it.each([
		[0.5, '500ms'],
		[90, '1m'],
		[3600, '1h'],
		[31536000, '1y'],
		[0, 'less than a millisecond'],
	])('names %s seconds %s', (seconds, expected) => {
		expect(secondsToHms(seconds)).toBe(expected);
	});
});
