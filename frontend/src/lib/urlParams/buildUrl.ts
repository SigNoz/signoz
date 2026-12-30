import { getWindowLocation } from 'lib/urlParams/location';
import { isFragmentParam } from 'lib/urlParams/placement';
import { adapterFor } from 'lib/urlParams/registry';
import type {
	BuildUrlOptions,
	ParamName,
	ParamValue,
	ReadLocation,
	UrlParams,
} from 'lib/urlParams/types';

// `Object.entries` widens the names to `string`.
function entriesOf(
	params: UrlParams,
): [ParamName, ParamValue<ParamName> | null | undefined][];
function entriesOf(params: UrlParams): [string, unknown][] {
	return Object.entries(params);
}

function applyParams(
	pathname: string,
	current: ReadLocation,
	params: UrlParams,
): string {
	const query = new URLSearchParams(current.search);
	const fragment = new URLSearchParams(current.hash.slice(1));
	const untouchedFragment = fragment.toString();

	entriesOf(params).forEach(([name, value]) => {
		// `undefined` keeps the current value. Only `null` removes it.
		if (value === undefined) {
			return;
		}

		const adapter = adapterFor(name);
		const target = isFragmentParam(name) ? fragment : query;

		if (value === null) {
			adapter.remove(name, target);
		} else {
			adapter.write(name, value, target);
		}
	});

	const search = query.toString();
	// Unchanged: keep the original text, or `#section` would become `#section=`.
	const hash =
		fragment.toString() === untouchedFragment
			? current.hash.slice(1)
			: fragment.toString();

	let url = pathname;
	if (search) {
		url += `?${search}`;
	}
	if (hash) {
		url += `#${hash}`;
	}
	return url;
}

/** An app path holding only the params passed. */
export function buildFreshUrl(
	pathname: string,
	params: UrlParams = {},
): string {
	return applyParams(pathname, { search: '', hash: '' }, params);
}

/**
 * An app path holding the current params, changed by the ones passed: `null`
 * removes a param.
 */
export function buildUrlKeepingParams(
	params: UrlParams = {},
	{ pathname, location }: BuildUrlOptions = {},
): string {
	const current = location ?? getWindowLocation();
	return applyParams(pathname ?? current.pathname, current, params);
}
