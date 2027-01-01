import { FRAGMENT_PARAMS } from 'lib/urlParams/constants';

/** Whether the param is kept in the fragment rather than the query. */
export function isFragmentParam(name: string): boolean {
	return FRAGMENT_PARAMS.some((param) => param === name);
}

export function isQueryParam(name: string): boolean {
	return !isFragmentParam(name);
}
