import { UTC_TIMEZONE } from 'components/CustomTimePicker/timezoneUtils';
import {
	DATE_FORMAT_STYLE,
	DATE_TIME_FORMATS,
	DateFormatStyle,
} from 'constants/dateTimeFormats';
import dayjs from 'dayjs';
import { renderHook } from 'tests/test-utils';

import { getBrowserDatePattern } from '../dateFormatStyle';
import useTimezoneFormatter from '../useTimezoneFormatter';

const TIMESTAMP = '2026-12-16T09:14:54.123Z';

const formatWith = (
	dateFormatStyle: DateFormatStyle,
	format: string,
): string => {
	const { result } = renderHook(() =>
		useTimezoneFormatter({ userTimezone: UTC_TIMEZONE, dateFormatStyle }),
	);
	return result.current.formatTimezoneAdjustedTimestamp(TIMESTAMP, format);
};

describe('useTimezoneFormatter', () => {
	it.each(Object.entries(DATE_TIME_FORMATS))(
		'keeps %s as it is with the default style',
		(_name, format) => {
			expect(formatWith(DATE_FORMAT_STYLE.DEFAULT, format)).toBe(
				dayjs(TIMESTAMP).tz(UTC_TIMEZONE.value).format(format),
			);
		},
	);

	it.each([
		[DATE_TIME_FORMATS.UK_DATETIME_SECONDS, '2026-12-16 09:14:54'],
		[DATE_TIME_FORMATS.UTC_US_MS, '2026-12-16, 09:14:54.123 (UTC +00:00)'],
	])('writes "%s" in ISO order', (format, expected) => {
		expect(formatWith(DATE_FORMAT_STYLE.ISO, format)).toBe(expected);
	});

	it.each([
		[DATE_TIME_FORMATS.ISO_DATETIME_MS, '12/16/2026 09:14:54.123'],
		[DATE_TIME_FORMATS.UTC_FULL, '12/16/2026 09:14:54 (UTC +00:00)'],
	])('writes "%s" in US order', (format, expected) => {
		expect(formatWith(DATE_FORMAT_STYLE.US, format)).toBe(expected);
	});

	it.each([
		[DATE_TIME_FORMATS.ISO_DATETIME_MS, '16/12/2026 09:14:54.123'],
		[DATE_TIME_FORMATS.UTC_US, '16/12/2026 09:14:54 (UTC +00:00)'],
	])('writes "%s" in UK/EU order', (format, expected) => {
		expect(formatWith(DATE_FORMAT_STYLE.UK, format)).toBe(expected);
	});

	it('writes the date in the browser locale order', () => {
		expect(
			formatWith(DATE_FORMAT_STYLE.BROWSER, DATE_TIME_FORMATS.ISO_DATETIME_MS),
		).toBe(
			dayjs(TIMESTAMP)
				.tz(UTC_TIMEZONE.value)
				.format(`${getBrowserDatePattern()} HH:mm:ss.SSS`),
		);
	});

	it('reformats an already formatted timestamp when the style changes', () => {
		let dateFormatStyle: DateFormatStyle = DATE_FORMAT_STYLE.DEFAULT;
		const { result, rerender } = renderHook(() =>
			useTimezoneFormatter({ userTimezone: UTC_TIMEZONE, dateFormatStyle }),
		);
		result.current.formatTimezoneAdjustedTimestamp(
			TIMESTAMP,
			DATE_TIME_FORMATS.UK_DATETIME_SECONDS,
		);

		dateFormatStyle = DATE_FORMAT_STYLE.ISO;
		rerender();

		expect(
			result.current.formatTimezoneAdjustedTimestamp(
				TIMESTAMP,
				DATE_TIME_FORMATS.UK_DATETIME_SECONDS,
			),
		).toBe('2026-12-16 09:14:54');
	});
});
