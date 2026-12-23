import { NPM_KEY_PREFIX } from './constants';

/** Stable key of a module across releases: its path, or its path inside the package without the version. */
export function moduleKey(relativeId: string): string {
	const marker = 'node_modules/';
	const i = relativeId.lastIndexOf(marker);
	return i >= 0
		? `${NPM_KEY_PREFIX}${relativeId.slice(i + marker.length)}`
		: relativeId.replace(/\?.*$/, '');
}
