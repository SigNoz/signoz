import {
	DATE_FORMAT_STYLE,
	DATE_PATTERN_BY_STYLE,
	DateFormatStyle,
} from 'constants/dateTimeFormats';

// A bracketed literal is matched first so a date inside it is skipped. A date that
// touches a letter belongs to another token (`MMM/DD/YYYY`) or a machine format
// (`YYYY-MM-DDTHH:mm`).
const LITERAL_OR_NUMERIC_DATE =
	/\[[^\]]+\]|(?<![A-Za-z])(?:YYYY-MM-DD|YYYY\/MM\/DD|MM\/DD\/YYYY|DD\/MM\/YYYY)(?![A-Za-z])/g;

// Arabic locales put a direction mark before each separator, which reorders the output.
const BIDI_MARKS = /[\u200E\u200F\u061C]/g;

const TOKEN_BY_PART: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {
	year: 'YYYY',
	month: 'MM',
	day: 'DD',
};

export function toDateFormatStyle(
	value: string | null,
): DateFormatStyle | undefined {
	return Object.values(DATE_FORMAT_STYLE).find((style) => style === value);
}

export function getBrowserDatePattern(locale?: string): string {
	return new Intl.DateTimeFormat(locale, {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
	})
		.formatToParts(new Date())
		.map((part) =>
			part.type === 'literal'
				? part.value.replace(BIDI_MARKS, '')
				: (TOKEN_BY_PART[part.type] ?? ''),
		)
		.join('')
		.trim();
}

export function getDatePattern(style: DateFormatStyle): string | undefined {
	return style === DATE_FORMAT_STYLE.BROWSER
		? getBrowserDatePattern()
		: DATE_PATTERN_BY_STYLE[style];
}

/**
 * Swaps the numeric date in a dayjs format for `datePattern`. Time, milliseconds
 * and timezone tokens stay as they are, and formats without a full numeric date
 * (month names, time only) come back unchanged.
 */
export function applyDatePattern(format: string, datePattern?: string): string {
	if (!datePattern) {
		return format;
	}
	return format.replace(LITERAL_OR_NUMERIC_DATE, (match) =>
		match.startsWith('[') ? match : datePattern,
	);
}
