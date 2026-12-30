import { COMPOSITE_QUERY_KEY } from 'lib/compositeQuery/constants';
import type {
	CompositeQueryAdapter,
	SerializedQuery,
} from 'lib/compositeQuery/types';
import type { UrlParts } from 'lib/urlParams/types';
import { emptyUrl } from 'lib/urlParams/url';
import { isPlainObject } from 'lodash-es';

const JSON_STRING = /"(?:[^"\\]|\\.)*"/g;

/** Replaces every `+` inside strings, leaving the one of an exponent (1e+21). */
function replacePluses(json: string, replacement: string): string {
	return json.replace(JSON_STRING, (text) => text.replaceAll('+', replacement));
}

/**
 * Some saved links hold `+` where the query had a space. `encode` escapes `+`, so
 * raw ones in a query without a single space come from such a link.
 */
function restoreSpaces(raw: string): string {
	return raw.includes(' ') ? raw : replacePluses(raw, ' ');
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

/** Writes the query as JSON in one param of the given part of the URL. */
export function createJsonAdapter(
	name: string,
	part: keyof UrlParts,
): CompositeQueryAdapter {
	return {
		name,
		encode: (query) => {
			const url = emptyUrl();
			url[part].set(
				COMPOSITE_QUERY_KEY,
				replacePluses(JSON.stringify(query), '\\u002B'),
			);
			return url;
		},
		matches: (url) => !!url[part].get(COMPOSITE_QUERY_KEY),
		decode: (url) => {
			const raw = url[part].get(COMPOSITE_QUERY_KEY);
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
		clear: (url) => url[part].delete(COMPOSITE_QUERY_KEY),
	};
}
