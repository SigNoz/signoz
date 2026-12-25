// Ported from @grafana/data 11.6.15 (Grafana Labs, Apache-2.0). Modified by SigNoz.

import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';

import { toFixed } from './scalers';
import type { FormattedValue, ValueFormatter } from './types';

dayjs.extend(utc);

type TimeScale = 'millisecond' | 'second';

const UNITS = [
	'year',
	'month',
	'week',
	'day',
	'hour',
	'minute',
	'second',
	'millisecond',
] as const;

const INTERVALS_IN_SECONDS = {
	year: 31536000,
	month: 2592000,
	week: 604800,
	day: 86400,
	hour: 3600,
	minute: 60,
	second: 1,
	millisecond: 0.001,
};

function toFixedScaled(
	value: number,
	decimals: number | null | undefined,
	ext: string,
): FormattedValue {
	const plural =
		Math.abs(value) > 1 &&
		[' min', ' hour', ' day', ' week', ' year'].includes(ext);
	return { text: toFixed(value, decimals), suffix: plural ? `${ext}s` : ext };
}

export const toNanoSeconds: ValueFormatter = (size, decimals) => {
	if (size === null) {
		return { text: '' };
	}
	const abs = Math.abs(size);
	if (abs < 1000) {
		return { text: toFixed(size, decimals), suffix: ' ns' };
	}
	if (abs < 1000000) {
		return toFixedScaled(size / 1000, decimals, ' µs');
	}
	if (abs < 1000000000) {
		return toFixedScaled(size / 1000000, decimals, ' ms');
	}
	if (abs < 60000000000) {
		return toFixedScaled(size / 1000000000, decimals, ' s');
	}
	if (abs < 3600000000000) {
		return toFixedScaled(size / 60000000000, decimals, ' min');
	}
	if (abs < 86400000000000) {
		return toFixedScaled(size / 3600000000000, decimals, ' hour');
	}
	return toFixedScaled(size / 86400000000000, decimals, ' day');
};

export const toMicroSeconds: ValueFormatter = (size, decimals) => {
	if (size === null) {
		return { text: '' };
	}
	if (Math.abs(size) < 1000) {
		return { text: toFixed(size, decimals), suffix: ' µs' };
	}
	if (Math.abs(size) < 1000000) {
		return toFixedScaled(size / 1000, decimals, ' ms');
	}
	return toFixedScaled(size / 1000000, decimals, ' s');
};

export const toMilliSeconds: ValueFormatter = (size, decimals) => {
	if (size === null) {
		return { text: '' };
	}
	const abs = Math.abs(size);
	if (abs < 1000) {
		return { text: toFixed(size, decimals), suffix: ' ms' };
	}
	if (abs < 60000) {
		return toFixedScaled(size / 1000, decimals, ' s');
	}
	if (abs < 3600000) {
		return toFixedScaled(size / 60000, decimals, ' min');
	}
	if (abs < 86400000) {
		return toFixedScaled(size / 3600000, decimals, ' hour');
	}
	if (abs < 31536000000) {
		return toFixedScaled(size / 86400000, decimals, ' day');
	}
	return toFixedScaled(size / 31536000000, decimals, ' year');
};

export const toSeconds: ValueFormatter = (size, decimals) => {
	if (size === null) {
		return { text: '' };
	}
	if (size === 0) {
		return { text: '0', suffix: ' s' };
	}
	const abs = Math.abs(size);
	if (abs < 0.000001) {
		return toFixedScaled(size * 1000000000, decimals, ' ns');
	}
	if (abs < 0.001) {
		return toFixedScaled(size * 1000000, decimals, ' µs');
	}
	if (abs < 1) {
		return toFixedScaled(size * 1000, decimals, ' ms');
	}
	if (abs < 60) {
		return { text: toFixed(size, decimals), suffix: ' s' };
	}
	if (abs < 3600) {
		return toFixedScaled(size / 60, decimals, ' min');
	}
	if (abs < 86400) {
		return toFixedScaled(size / 3600, decimals, ' hour');
	}
	if (abs < 604800) {
		return toFixedScaled(size / 86400, decimals, ' day');
	}
	if (abs < 31536000) {
		return toFixedScaled(size / 604800, decimals, ' week');
	}
	return toFixedScaled(size / 31556900, decimals, ' year');
};

export const toMinutes: ValueFormatter = (size, decimals) => {
	if (size === null) {
		return { text: '' };
	}
	const abs = Math.abs(size);
	if (abs < 60) {
		return { text: toFixed(size, decimals), suffix: ' min' };
	}
	if (abs < 1440) {
		return toFixedScaled(size / 60, decimals, ' hour');
	}
	if (abs < 10080) {
		return toFixedScaled(size / 1440, decimals, ' day');
	}
	if (abs < 604800) {
		return toFixedScaled(size / 10080, decimals, ' week');
	}
	return toFixedScaled(size / 525948, decimals, ' year');
};

export const toHours: ValueFormatter = (size, decimals) => {
	if (size === null) {
		return { text: '' };
	}
	const abs = Math.abs(size);
	if (abs < 24) {
		return { text: toFixed(size, decimals), suffix: ' hour' };
	}
	if (abs < 168) {
		return toFixedScaled(size / 24, decimals, ' day');
	}
	if (abs < 8760) {
		return toFixedScaled(size / 168, decimals, ' week');
	}
	return toFixedScaled(size / 8760, decimals, ' year');
};

export const toDays: ValueFormatter = (size, decimals) => {
	if (size === null) {
		return { text: '' };
	}
	if (Math.abs(size) < 7) {
		return toFixedScaled(size, decimals, ' day');
	}
	if (Math.abs(size) < 365) {
		return toFixedScaled(size / 7, decimals, ' week');
	}
	return toFixedScaled(size / 365, decimals, ' year');
};

function toDuration(
	size: number,
	decimals: number | null | undefined,
	timeScale: TimeScale,
): FormattedValue {
	if (size === null) {
		return { text: '' };
	}
	if (size === 0) {
		return { text: '0', suffix: ` ${timeScale}s` };
	}
	if (size < 0) {
		const positive = toDuration(-size, decimals, timeScale);
		positive.suffix = `${positive.suffix || ''} ago`;
		return positive;
	}
	let remaining = size * (INTERVALS_IN_SECONDS[timeScale] * 1000);
	const strings: string[] = [];
	let decrementDecimals = false;
	let decimalsCount = decimals ?? 0;
	for (let i = 0; i < UNITS.length && decimalsCount >= 0; i++) {
		const interval = INTERVALS_IN_SECONDS[UNITS[i]] * 1000;
		const value = remaining / interval;
		if (value >= 1 || decrementDecimals) {
			decrementDecimals = true;
			const floor = Math.floor(value);
			strings.push(`${floor} ${UNITS[i]}${floor !== 1 ? 's' : ''}`);
			remaining %= interval;
			decimalsCount--;
		}
	}
	return { text: strings.join(', ') };
}

export const toDurationInMilliseconds: ValueFormatter = (size, decimals) =>
	toDuration(size, decimals, 'millisecond');

export const toDurationInSeconds: ValueFormatter = (size, decimals) =>
	toDuration(size, decimals, 'second');

export const toDurationInHoursMinutesSeconds = (
	size: number,
): FormattedValue => {
	if (size < 0) {
		const positive = toDurationInHoursMinutesSeconds(-size);
		positive.suffix = `${positive.suffix || ''} ago`;
		return positive;
	}
	const parts = [
		Math.floor(size / 3600),
		Math.floor((size % 3600) / 60),
		Math.floor((size % 3600) % 60),
	];
	return { text: parts.map((n) => (n > 9 ? `${n}` : `0${n}`)).join(':') };
};

export const toDurationInDaysHoursMinutesSeconds = (
	size: number,
): FormattedValue => {
	if (size < 0) {
		const positive = toDurationInDaysHoursMinutesSeconds(-size);
		positive.suffix = `${positive.suffix || ''} ago`;
		return positive;
	}
	const numDays = Math.floor(size / (24 * 3600));
	const dayString = numDays > 0 ? `${numDays} d ` : '';
	const hms = toDurationInHoursMinutesSeconds(size - numDays * 24 * 3600);
	return { text: dayString + hms.text };
};

export const toTimeTicks: ValueFormatter = (size, decimals) =>
	toSeconds(size / 100, decimals);

function formatUtc(ms: number, format: string): string {
	const date = dayjs.utc(ms);
	return date.isValid() ? date.format(format) : 'Invalid date';
}

export const toClockMilliseconds: ValueFormatter = (size, decimals) => {
	if (size === null) {
		return { text: '' };
	}
	if (size < 1000) {
		return { text: formatUtc(size, 'SSS[m][s]') };
	}
	if (size < 60000) {
		return {
			text: formatUtc(size, decimals === 0 ? 'ss[s]' : 'ss[s]:SSS[m][s]'),
		};
	}
	if (size < 3600000) {
		let format = 'mm[m]:ss[s]:SSS[m][s]';
		if (decimals === 0) {
			format = 'mm[m]';
		} else if (decimals === 1) {
			format = 'mm[m]:ss[s]';
		}
		return { text: formatUtc(size, format) };
	}
	let format = 'mm[m]:ss[s]:SSS[m][s]';
	const hours = `${Math.floor((size ?? 0) / 3600000)}h`;
	if (decimals === 0) {
		format = '';
	} else if (decimals === 1) {
		format = 'mm[m]';
	} else if (decimals === 2) {
		format = 'mm[m]:ss[s]';
	}
	return { text: format ? `${hours}:${formatUtc(size, format)}` : hours };
};

export const toClockSeconds: ValueFormatter = (size, decimals) =>
	toClockMilliseconds(size * 1000, decimals);
