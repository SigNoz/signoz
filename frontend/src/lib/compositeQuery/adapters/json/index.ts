import { COMPOSITE_QUERY_KEY } from 'lib/compositeQuery/constants';
import type {
	CompositeQueryAdapter,
	SerializedQuery,
} from 'lib/compositeQuery/types';
import { isPlainObject } from 'lodash-es';

// Every `+` but the one of an exponent, which JSON writes outside strings (1e+21).
const PLUS = /(?<!\de)\+/g;

/**
 * Some saved links hold `+` where the query had a space. `encode` escapes `+`, so
 * raw ones in a query without a single space come from such a link.
 */
function restoreSpaces(raw: string): string {
	return raw.includes(' ') ? raw : raw.replace(PLUS, ' ');
}

function isSerializedQuery(value: unknown): value is SerializedQuery {
	return isPlainObject(value);
}

function parseJson(raw: string): unknown {
	try {
		return JSON.parse(restoreSpaces(raw));
	} catch {
		// Older links are encoded twice, and URLSearchParams undoes only one.
		return JSON.parse(decodeURIComponent(raw.replace(/\+/g, ' ')));
	}
}

export const jsonAdapter: CompositeQueryAdapter = {
	name: 'json',
	encode: (query) =>
		new URLSearchParams({
			[COMPOSITE_QUERY_KEY]: JSON.stringify(query).replace(PLUS, '\\u002B'),
		}),
	matches: (params) => !!params.get(COMPOSITE_QUERY_KEY),
	decode: (params) => {
		const raw = params.get(COMPOSITE_QUERY_KEY);
		if (!raw) {
			return null;
		}

		try {
			const parsed = parseJson(raw);
			return isSerializedQuery(parsed) ? parsed : null;
		} catch {
			return null;
		}
	},
};
