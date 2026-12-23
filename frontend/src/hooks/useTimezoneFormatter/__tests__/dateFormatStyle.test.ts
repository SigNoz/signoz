import {
	DATE_FORMAT_STYLE,
	DATE_TIME_FORMATS,
} from 'constants/dateTimeFormats';

import {
	applyDatePattern,
	getBrowserDatePattern,
	getDatePattern,
	toDateFormatStyle,
} from '../dateFormatStyle';

describe('applyDatePattern', () => {
	it.each([
		[DATE_TIME_FORMATS.ISO_DATETIME_MS, 'DD/MM/YYYY HH:mm:ss.SSS'],
		[DATE_TIME_FORMATS.SLASH_DATETIME, 'DD/MM/YYYY HH:mm'],
		[DATE_TIME_FORMATS.US_DATETIME_SECONDS, 'DD/MM/YYYY, HH:mm:ss'],
		[DATE_TIME_FORMATS.UTC_US_MS, 'DD/MM/YYYY, HH:mm:ss.SSS (UTC Z)'],
	])('rewrites only the date in "%s"', (format, expected) => {
		expect(applyDatePattern(format, 'DD/MM/YYYY')).toBe(expected);
	});

	it.each([
		DATE_TIME_FORMATS.TIME_UTC_MS,
		DATE_TIME_FORMATS.DASH_DATETIME_UTC,
		DATE_TIME_FORMATS.DATE_SHORT,
		DATE_TIME_FORMATS.SPAN_POPOVER_DATE,
	])('leaves "%s" alone, as it has no full numeric date', (format) => {
		expect(applyDatePattern(format, 'YYYY-MM-DD')).toBe(format);
	});

	it.each(['MMM/DD/YYYY', '[YYYY-MM-DD] HH:mm', 'YYYY-MM-DDTHH:mm:ssZ'])(
		'leaves "%s" alone, as its date is not a plain numeric date',
		(format) => {
			expect(applyDatePattern(format, 'DD/MM/YYYY')).toBe(format);
		},
	);

	it('leaves the format alone without a date pattern', () => {
		expect(applyDatePattern(DATE_TIME_FORMATS.UK_DATETIME_SECONDS)).toBe(
			DATE_TIME_FORMATS.UK_DATETIME_SECONDS,
		);
	});
});

describe('getDatePattern', () => {
	it.each([
		[DATE_FORMAT_STYLE.DEFAULT, undefined],
		[DATE_FORMAT_STYLE.ISO, 'YYYY-MM-DD'],
		[DATE_FORMAT_STYLE.US, 'MM/DD/YYYY'],
		[DATE_FORMAT_STYLE.UK, 'DD/MM/YYYY'],
	])('maps %s to %s', (style, expected) => {
		expect(getDatePattern(style)).toBe(expected);
	});

	it('follows the browser locale for the browser style', () => {
		const RealDateTimeFormat = Intl.DateTimeFormat;
		const dateTimeFormat = jest
			.spyOn(Intl, 'DateTimeFormat')
			.mockImplementation(
				(_locale, options) => new RealDateTimeFormat('de-DE', options),
			);

		expect(getDatePattern(DATE_FORMAT_STYLE.BROWSER)).toBe('DD.MM.YYYY');

		dateTimeFormat.mockRestore();
	});
});

describe('getBrowserDatePattern', () => {
	it.each([
		['en-US', 'MM/DD/YYYY'],
		['en-GB', 'DD/MM/YYYY'],
		['de-DE', 'DD.MM.YYYY'],
		['sv-SE', 'YYYY-MM-DD'],
		['hu-HU', 'YYYY. MM. DD.'],
		['ar-EG', 'DD/MM/YYYY'],
		['ar-AE', 'DD/MM/YYYY'],
	])('reads the date order and separator of %s', (locale, expected) => {
		expect(getBrowserDatePattern(locale)).toBe(expected);
	});
});

describe('toDateFormatStyle', () => {
	it('returns a known style', () => {
		expect(toDateFormatStyle('iso')).toBe(DATE_FORMAT_STYLE.ISO);
	});

	it.each(['yyyy', '', null])('rejects %p', (value) => {
		expect(toDateFormatStyle(value)).toBeUndefined();
	});
});
