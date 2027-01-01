import { getWindowLocation } from 'lib/urlParams/location';
import { isFragmentParam, isQueryParam } from 'lib/urlParams/placement';
import { adapterFor } from 'lib/urlParams/registry';
import type { ParamName, ParamValue, ReadLocation } from 'lib/urlParams/types';

function getSource(
	name: ParamName,
	{ search, hash }: ReadLocation,
): URLSearchParams {
	return new URLSearchParams(isFragmentParam(name) ? hash.slice(1) : search);
}

/** `null` when the param is missing or broken. */
export function readParam<K extends ParamName>(
	name: K,
	location: ReadLocation = getWindowLocation(),
): ParamValue<K> | null {
	return adapterFor(name).read(name, getSource(name, location));
}

/** `true` even when the value is broken. */
export function hasParam(
	name: ParamName,
	location: ReadLocation = getWindowLocation(),
): boolean {
	return adapterFor(name).has(name, getSource(name, location));
}

/**
 * The query and fragment params together, as the URL holds them. A key in both
 * takes its value from the place it belongs.
 */
export function getMergedSearchParams(
	location: ReadLocation = getWindowLocation(),
): URLSearchParams {
	const query = new URLSearchParams(location.search);
	const fragment = new URLSearchParams(location.hash.slice(1));
	const merged = new URLSearchParams();

	// Each loop skips a copy in the wrong place when the right place has the key.
	query.forEach((value, key) => {
		if (isFragmentParam(key) && fragment.has(key)) {
			return;
		}
		merged.append(key, value);
	});

	fragment.forEach((value, key) => {
		if (isQueryParam(key) && query.has(key)) {
			return;
		}
		merged.append(key, value);
	});

	return merged;
}
