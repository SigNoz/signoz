// Ported from @grafana/data 11.6.15 (Grafana Labs, Apache-2.0). Modified by SigNoz.

import { clamp } from 'lodash-es';

import type { FormattedValue, ValueFormatter } from './types';

function getDecimalsForValue(value: number): number {
	const absValue = Math.abs(value);
	const log10 = Math.floor(Math.log(absValue) / Math.LN10);
	let dec = -log10 + 1;
	const magn = 10 ** -dec;
	const norm = absValue / magn;
	if (norm > 2.25) {
		++dec;
	}
	if (value % 1 === 0) {
		dec = 0;
	}
	return Math.max(0, dec);
}

export function toFixed(value: number, decimals?: number | null): string {
	if (value === null) {
		return '';
	}
	if (value === Number.NEGATIVE_INFINITY || value === Number.POSITIVE_INFINITY) {
		return value.toLocaleString();
	}
	const places = decimals ?? getDecimalsForValue(value);
	if (value === 0) {
		return value.toFixed(places);
	}
	const factor = places ? 10 ** Math.max(0, places) : 1;
	const formatted = String(Math.round(value * factor) / factor);
	if (formatted.includes('e')) {
		return formatted;
	}
	const decimalPos = formatted.indexOf('.');
	const precision = decimalPos === -1 ? 0 : formatted.length - decimalPos - 1;
	if (precision < places) {
		return (
			(precision ? formatted : `${formatted}.`) +
			String(factor).slice(1, places - precision + 1)
		);
	}
	return formatted;
}

export function toFixedUnit(unit: string, asPrefix?: boolean): ValueFormatter {
	return (size, decimals): FormattedValue => {
		if (size === null) {
			return { text: '' };
		}
		const text = toFixed(size, decimals);
		if (unit) {
			return asPrefix ? { text, prefix: unit } : { text, suffix: ` ${unit}` };
		}
		return { text };
	};
}

export function booleanValueFormatter(t: string, f: string): ValueFormatter {
	return (value): FormattedValue => ({ text: value ? t : f });
}

export function scaledUnits(
	factor: number,
	extArray: string[],
	offset = 0,
): ValueFormatter {
	return (size, decimals): FormattedValue => {
		if (size === null || size === undefined) {
			return { text: '' };
		}
		if (
			size === Number.NEGATIVE_INFINITY ||
			size === Number.POSITIVE_INFINITY ||
			Number.isNaN(Number(size))
		) {
			return { text: size.toLocaleString() };
		}
		const siIndex =
			size === 0 ? 0 : Math.floor(Math.log10(Math.abs(size)) / Math.log10(factor));
		const suffix = extArray[clamp(offset + siIndex, 0, extArray.length - 1)];
		return {
			text: toFixed(
				size / factor ** clamp(siIndex, -offset, extArray.length - offset - 1),
				decimals,
			),
			suffix,
		};
	};
}

const SI_PREFIXES = [
	'f',
	'p',
	'n',
	'µ',
	'm',
	'',
	'k',
	'M',
	'G',
	'T',
	'P',
	'E',
	'Z',
	'Y',
];
const SI_BASE_INDEX = SI_PREFIXES.indexOf('');
const BIN_PREFIXES = ['', 'Ki', 'Mi', 'Gi', 'Ti', 'Pi', 'Ei', 'Zi', 'Yi'];
const COUNT_PREFIXES = ['', 'K', 'M', 'B', 'T'];

export function getOffsetFromSIPrefix(c: string): number {
	const charIndex = SI_PREFIXES.findIndex(
		(prefix) => prefix.normalize('NFKD') === c.normalize('NFKD'),
	);
	return charIndex < 0 ? 0 : charIndex - SI_BASE_INDEX;
}

export function binaryPrefix(unit: string, offset = 0): ValueFormatter {
	return scaledUnits(
		1024,
		BIN_PREFIXES.map((p) => ` ${p}${unit}`),
		offset,
	);
}

export function SIPrefix(unit: string, offset = 0): ValueFormatter {
	return scaledUnits(
		1000,
		SI_PREFIXES.map((p) => ` ${p}${unit}`),
		SI_BASE_INDEX + offset,
	);
}

export function currency(symbol: string, asSuffix?: boolean): ValueFormatter {
	const scaler = scaledUnits(1000, COUNT_PREFIXES);
	return (value, decimals): FormattedValue => {
		if (value === null || value === undefined) {
			return { text: '' };
		}
		const isNegative = value < 0;
		const scaled = scaler(isNegative ? Math.abs(value) : value, decimals);
		if (asSuffix) {
			scaled.suffix =
				scaled.suffix !== undefined ? `${scaled.suffix}${symbol}` : undefined;
		} else {
			scaled.prefix = symbol;
		}
		if (isNegative) {
			scaled.prefix = `-${scaled.prefix?.length ? scaled.prefix : ''}`;
		}
		return scaled;
	};
}

export function simpleCountUnit(symbol: string): ValueFormatter {
	const scaler = scaledUnits(1000, COUNT_PREFIXES);
	return (size, decimals): FormattedValue => {
		if (size === null) {
			return { text: '' };
		}
		const scaled = scaler(size, decimals);
		scaled.suffix += ` ${symbol}`;
		return scaled;
	};
}
