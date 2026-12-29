import { parseContextLinkUrl } from 'utils/contextLinks/parseContextLinkUrl';

import type { UrlParam } from './types';

// A link URL must be absolute (http/https), root-relative (`/path`), or start with a
// leading `{{var}}/` segment (a variable that resolves to a host/path at click-time).
const CONTEXT_LINK_URL_PATTERN = /^(https?:\/\/|\/|{{.*}}\/)/;

/**
 * Whether the URL is well-formed for a context link. Empty is treated as valid so the
 * editor doesn't nag while a row is still being filled in — emptiness is a separate concern.
 */
export function isValidContextLinkUrl(url: string): boolean {
	if (!url) {
		return true;
	}
	return CONTEXT_LINK_URL_PATTERN.test(url);
}

/** Inserts `variable` into `current` at `cursorPosition`, or appends when it's unknown. */
export function insertVariableAtCursor(
	current: string,
	variable: string,
	cursorPosition?: number,
): string {
	if (cursorPosition === undefined) {
		return current + variable;
	}
	return (
		current.slice(0, cursorPosition) + variable + current.slice(cursorPosition)
	);
}

/** Parses the `?a=b&c=d` query string of a URL into decoded key/value rows. */
export function getUrlParams(url: string): UrlParam[] {
	return parseContextLinkUrl(url)
		.params.filter(([key]) => key !== '')
		.map(([key, value]) => ({ key, value }));
}

/** Rewrites `url`'s query string from `params`, dropping rows with an empty key. */
export function updateUrlWithParams(url: string, params: UrlParam[]): string {
	const { baseUrl } = parseContextLinkUrl(url);
	const queryString = params
		.filter((param) => param.key.trim() !== '')
		.map(
			(param) =>
				`${encodeURIComponent(param.key.trim())}=${encodeURIComponent(
					param.value,
				)}`,
		)
		.join('&');

	return queryString ? `${baseUrl}?${queryString}` : baseUrl;
}
