interface ParsedContextLinkUrl {
	baseUrl: string;
	params: [key: string, value: string][];
}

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

/**
 * Splits a context link into its base URL and decoded params. Only the first `?`
 * and the first `=` of a param are separators: nuqs leaves both raw in values.
 */
export function parseContextLinkUrl(url: string): ParsedContextLinkUrl {
	const queryStart = url.indexOf('?');
	if (queryStart === -1) {
		return { baseUrl: url, params: [] };
	}

	return {
		baseUrl: url.slice(0, queryStart),
		params: [...new URLSearchParams(url.slice(queryStart + 1))].map(
			([key, value]) => [key, decodeTwiceEncoded(value)],
		),
	};
}
