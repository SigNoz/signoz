import type { ContextLinkParam, ParsedContextLinkUrl } from './types';

// `#key=`, and not the `#/route` of another app, a `#section` or a `#:~:text=`.
const FRAGMENT_PARAMS_START = /#(?=[\w.-]+=)/;

// Links copied before the query was encoded once hold values encoded twice.
// Every encoder escapes `"`, so a raw one means there is nothing left to undo.
function decodeTwiceEncoded(value: string): string {
	if (value.includes('"')) {
		return value;
	}

	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}

function parseParams(search: string): ContextLinkParam[] {
	return [...new URLSearchParams(search)].map(([key, value]) => [
		key,
		decodeTwiceEncoded(value),
	]);
}

/**
 * Splits a context link into its base URL and decoded params. Only the first `?`
 * and the first `=` of a param are separators: nuqs leaves both raw in values.
 */
export function parseContextLinkUrl(url: string): ParsedContextLinkUrl {
	const [beforeFragment] = url.split(FRAGMENT_PARAMS_START, 1);
	const [baseUrl] = beforeFragment.split('?', 1);

	return {
		baseUrl,
		params: parseParams(beforeFragment.slice(baseUrl.length + 1)),
		fragmentParams: parseParams(url.slice(beforeFragment.length + 1)),
	};
}
