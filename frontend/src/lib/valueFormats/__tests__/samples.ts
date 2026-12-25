const HOUR = 3600000;

// Local-time dates, so the expected strings hold in any time zone
export const NOW = new Date(2026, 5, 17, 12, 0, 0).getTime();

export const NUMBER_SAMPLES: [number, number | undefined][] = [
	[0, undefined],
	[0.000123, undefined],
	[-1.5, 0],
	[1536, 2],
	[93784567.891, undefined],
	[1e13, 3],
];

export const DATE_SAMPLES: [number, undefined][] = [
	[new Date(2026, 0, 2, 3, 4, 5).getTime(), undefined],
	[NOW - 3 * HOUR, undefined],
	[NOW + 40 * 24 * HOUR, undefined],
];

export const CUSTOM_IDS = [
	'',
	'unknown',
	'{req}',
	'foo:bar',
	'prefix:$',
	'suffix:qps',
	'time:YYYY-MM-DD',
	'si:ms',
	'si:B',
	'count:x',
	'currency:¤',
	'bool:a/b',
	'bool:a',
];

export const TIME_SPANS = [
	'',
	'5',
	'5s',
	'250ms',
	'1.5h',
	'2M',
	'now',
	'now/d',
	'now-5m',
	'+1d',
	'$interval',
	'abc',
	'5x',
];
