// Ported from @grafana/data 11.6.15 (Grafana Labs, Apache-2.0). Modified by SigNoz.

import { toFixed } from './scalers';
import type { FormattedValue, ValueFormatter } from './types';

export const stringFormatter: ValueFormatter = (value) => ({
	text: `${value}`,
});

export const locale: ValueFormatter = (value, decimals) => {
	if (value === null || value === undefined) {
		return { text: '' };
	}
	return {
		text: value.toLocaleString(undefined, {
			maximumFractionDigits: decimals ?? undefined,
		}),
	};
};

export const toPercent: ValueFormatter = (size, decimals) =>
	size === null ? { text: '' } : { text: toFixed(size, decimals), suffix: '%' };

export const toPercentUnit: ValueFormatter = (size, decimals) =>
	size === null
		? { text: '' }
		: { text: toFixed(100 * size, decimals), suffix: '%' };

export const toHex: ValueFormatter = (value, decimals) =>
	value === null || value === undefined
		? { text: '' }
		: {
				text: parseFloat(toFixed(value, decimals)).toString(16).toUpperCase(),
			};

export const toHex0x: ValueFormatter = (value, decimals): FormattedValue => {
	if (value === null || value === undefined) {
		return { text: '' };
	}
	const { text } = toHex(value, decimals);
	return { text: text.startsWith('-') ? `-0x${text.slice(1)}` : `0x${text}` };
};

export const sci: ValueFormatter = (value, decimals) =>
	value === null || value === undefined
		? { text: '' }
		: { text: value.toExponential(decimals ?? undefined) };
