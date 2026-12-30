import type { ContextLinkParam, ParsedContextLinkUrl } from './types';

function renderParams(params: ContextLinkParam[]): string {
	return params
		.map(
			([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`,
		)
		.join('&');
}

/** The inverse of `parseContextLinkUrl`. */
export function buildContextLinkUrl({
	baseUrl,
	params,
	fragmentParams,
}: ParsedContextLinkUrl): string {
	const query = params.length > 0 ? `?${renderParams(params)}` : '';
	const fragment =
		fragmentParams.length > 0 ? `#${renderParams(fragmentParams)}` : '';
	return `${baseUrl}${query}${fragment}`;
}
