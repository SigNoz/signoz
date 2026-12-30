import type { UrlParts } from 'lib/urlParams/types';

const FRAGMENT_PREFIX = '#';

/** The key nuqs holds a fragment param under, so `?a` and `#a` stay apart. */
export function toFragmentKey(key: string): string {
	return `${FRAGMENT_PREFIX}${key}`;
}

/** nuqs keeps one flat list of params, so fragment ones carry a prefix in it. */
export function toNuqsParams({ query, fragment }: UrlParts): URLSearchParams {
	const params = new URLSearchParams(query);
	fragment.forEach((value, key) => params.append(toFragmentKey(key), value));
	return params;
}

export function fromNuqsParams(params: URLSearchParams): UrlParts {
	const query = new URLSearchParams();
	const fragment = new URLSearchParams();
	params.forEach((value, key) => {
		if (key.startsWith(FRAGMENT_PREFIX)) {
			fragment.append(key.slice(FRAGMENT_PREFIX.length), value);
		} else {
			query.append(key, value);
		}
	});
	return { query, fragment };
}
