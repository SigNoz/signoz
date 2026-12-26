// Ported from @grafana/data 11.6.15 (Grafana Labs, Apache-2.0). Modified by SigNoz.

import { toDateTimeValueFormatter } from './dateTimeFormats';
import { buildFormats } from './formats';
import {
	booleanValueFormatter,
	currency,
	getOffsetFromSIPrefix,
	SIPrefix,
	simpleCountUnit,
	toFixedUnit,
} from './scalers';
import type { FormattedValue, ValueFormatter } from './types';

let formats: Record<string, ValueFormatter> | undefined;

export function formattedValueToString(value: FormattedValue): string {
	return `${value.prefix ?? ''}${value.text}${value.suffix ?? ''}`;
}

function getCustomFormat(key: string, sub: string): ValueFormatter | undefined {
	switch (key) {
		case 'prefix':
			return toFixedUnit(sub, true);
		case 'suffix':
			return toFixedUnit(sub, false);
		case 'time':
			return toDateTimeValueFormatter(sub);
		case 'si': {
			const offset = getOffsetFromSIPrefix(sub.charAt(0));
			return SIPrefix(offset === 0 ? sub : sub.substring(1), offset);
		}
		case 'count':
			return simpleCountUnit(sub);
		case 'currency':
			return currency(sub);
		case 'bool': {
			const slash = sub.indexOf('/');
			return slash >= 0
				? booleanValueFormatter(sub.substring(0, slash), sub.substring(slash + 1))
				: booleanValueFormatter(sub, '-');
		}
		default:
			return undefined;
	}
}

export function getValueFormat(id?: string): ValueFormatter {
	if (!id) {
		return toFixedUnit('');
	}
	formats ??= buildFormats();
	const format = formats[id];
	if (format) {
		return format;
	}
	const colon = id.indexOf(':');
	const custom =
		colon > 0
			? getCustomFormat(id.substring(0, colon), id.substring(colon + 1))
			: undefined;
	return custom ?? toFixedUnit(id);
}
