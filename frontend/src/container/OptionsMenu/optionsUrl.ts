import type { UrlParts } from 'lib/urlParams/types';

import { URL_OPTIONS } from './constants';
import type { OptionsQuery } from './types';

/** Older links hold the options in the query. */
export function readOptions({ query, fragment }: UrlParts): string | null {
	return fragment.get(URL_OPTIONS) || query.get(URL_OPTIONS);
}

export function writeOptions(url: UrlParts, options: OptionsQuery): void {
	url.query.delete(URL_OPTIONS);
	url.fragment.set(URL_OPTIONS, JSON.stringify(options));
}
