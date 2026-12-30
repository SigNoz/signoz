import type { UrlLocation } from 'lib/urlParams/types';
import { stripBasePath } from 'utils/basePath';

/** The browser's location as an app path, without the install prefix. */
export function getWindowLocation(): UrlLocation {
	const { pathname, search, hash } = window.location;
	return { pathname: stripBasePath(pathname), search, hash };
}
