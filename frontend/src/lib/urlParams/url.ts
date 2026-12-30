import type { AppLocation } from 'lib/router/types';
import type { UrlParts } from 'lib/urlParams/types';
import { renderQueryString } from 'nuqs/adapters/custom';

export function emptyUrl(): UrlParts {
	return { query: new URLSearchParams(), fragment: new URLSearchParams() };
}

export function readUrl({
	search,
	hash,
}: Pick<AppLocation, 'search' | 'hash'>): UrlParts {
	return {
		query: new URLSearchParams(search),
		fragment: new URLSearchParams(hash.slice(1)),
	};
}

/** `renderQueryString` needs `size`, which Safari 16 lacks, to spot an empty list. */
function renderQuery(query: URLSearchParams): string {
	return query.toString() ? renderQueryString(query) : '';
}

function renderFragment(fragment: URLSearchParams): string {
	const params = Array.from(fragment, ([key, value]) => {
		const param = renderQueryString(new URLSearchParams({ [key]: value }));
		// An anchor such as `#section` reads as a param without a value.
		return value ? param.slice(1) : param.slice(1, -1);
	});
	return params.length > 0 ? `#${params.join('&')}` : '';
}

export function buildUrl(
	pathname: string,
	{ query, fragment }: UrlParts,
): string {
	return `${pathname}${renderQuery(query)}${renderFragment(fragment)}`;
}
