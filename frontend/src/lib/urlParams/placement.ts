import { FRAGMENT_PARAMS } from 'lib/urlParams/constants';
import type { ParamName } from 'lib/urlParams/types';

/** Whether the param is kept in the fragment rather than the query. */
export function isFragmentParam(name: ParamName): boolean {
	return FRAGMENT_PARAMS.includes(name);
}
