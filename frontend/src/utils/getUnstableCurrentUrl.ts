import type { UrlParts } from 'lib/urlParams/types';
import { readUrl } from 'lib/urlParams/url';
import { getUnstableCurrentSearchParams } from 'utils/getUnstableCurrentSearchParams';

/** `getUnstableCurrentSearchParams` with the fragment. The same limits apply. */
export function getUnstableCurrentUrl(): UrlParts {
	return {
		query: getUnstableCurrentSearchParams(),
		fragment: readUrl(window.location).fragment,
	};
}
