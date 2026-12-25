// Ported from @grafana/data 11.6.15 (Grafana Labs, Apache-2.0). Modified by SigNoz.

import dayjs, { Dayjs } from 'dayjs';

import type { ValueFormatter } from './types';

export const DEFAULT_DATE_FORMAT = 'YYYY-MM-DD HH:mm:ss';

const INVALID_DATE = 'Invalid date';

function formatDate(value: number, pattern: string): string {
	const date = dayjs(value);
	// `time:` units are written in moment syntax, which escapes with a backslash
	return date.isValid()
		? date.format(pattern.replace(/\\(.)/g, '[$1]'))
		: INVALID_DATE;
}

export function toDateTimeValueFormatter(
	pattern: string,
	todayPattern?: string,
): ValueFormatter {
	return (value) => ({
		text: formatDate(
			value,
			todayPattern && dayjs().isSame(value, 'day') ? todayPattern : pattern,
		),
	});
}

export function localTimeFormat(options: Intl.DateTimeFormatOptions): string {
	const format = new Intl.DateTimeFormat([...navigator.languages], options);
	const { hour12 } = format.resolvedOptions();
	const mapping: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {
		year: 'YYYY',
		month: 'MM',
		day: 'DD',
		hour: hour12 ? 'hh' : 'HH',
		minute: 'mm',
		second: 'ss',
		weekday: 'ddd',
		era: 'N',
		dayPeriod: 'A',
		timeZoneName: 'Z',
	};
	return format
		.formatToParts(new Date())
		.map((part) => mapping[part.type] || part.value)
		.join('');
}

// moment counts whole calendar months first, then the remaining milliseconds
function monthsAndMsBetween(from: Dayjs, to: Dayjs): [number, number] {
	let months = (to.year() - from.year()) * 12 + to.month() - from.month();
	if (from.add(months, 'month').isAfter(to)) {
		months -= 1;
	}
	return [months, to.valueOf() - from.add(months, 'month').valueOf()];
}

function humanize(months: number, ms: number): string {
	const monthDays = Math.round((months * 146097) / 4800);
	const inUnit = (unitMs: number): number =>
		Math.round(monthDays * (86400000 / unitMs) + ms / unitMs);
	const seconds = inUnit(1000);
	const minutes = inUnit(60000);
	const hours = inUnit(3600000);
	const days = inUnit(86400000);
	const totalMonths = months + ((ms / 86400000) * 4800) / 146097;
	const roundedMonths = Math.round(totalMonths);
	const years = Math.round(totalMonths / 12);

	if (seconds <= 44) {
		return 'a few seconds';
	}
	if (minutes <= 1) {
		return 'a minute';
	}
	if (minutes < 45) {
		return `${minutes} minutes`;
	}
	if (hours <= 1) {
		return 'an hour';
	}
	if (hours < 22) {
		return `${hours} hours`;
	}
	if (days <= 1) {
		return 'a day';
	}
	if (days < 26) {
		return `${days} days`;
	}
	if (roundedMonths <= 1) {
		return 'a month';
	}
	if (roundedMonths < 11) {
		return `${roundedMonths} months`;
	}
	return years <= 1 ? 'a year' : `${years} years`;
}

export const dateTimeFromNow: ValueFormatter = (value) => {
	const date = dayjs(value);
	if (!date.isValid()) {
		return { text: INVALID_DATE };
	}
	const now = dayjs();
	const isFuture = date.isAfter(now);
	const [months, ms] = isFuture
		? monthsAndMsBetween(now, date)
		: monthsAndMsBetween(date, now);
	// Month arithmetic overflows at the edge of the Date range
	if (Number.isNaN(ms)) {
		return { text: INVALID_DATE };
	}
	const distance = humanize(months, ms);
	return { text: isFuture ? `in ${distance}` : `${distance} ago` };
};
