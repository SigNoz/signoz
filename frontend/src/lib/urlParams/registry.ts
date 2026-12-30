import { base64JsonAdapter } from 'lib/urlParams/adapters/base64Json';
import { compositeQueryAdapter } from 'lib/urlParams/adapters/compositeQuery';
import { jsonAdapter } from 'lib/urlParams/adapters/json';
import { plainAdapter } from 'lib/urlParams/adapters/plain';
import { stringAdapter } from 'lib/urlParams/adapters/string';
import type { ParamAdapter, ParamName, ParamValue } from 'lib/urlParams/types';

// The first match wins.
const PARAM_ADAPTERS: ParamAdapter[] = [
	compositeQueryAdapter,
	jsonAdapter,
	base64JsonAdapter,
	stringAdapter,
];

export function adapterFor<K extends ParamName>(
	name: K,
): ParamAdapter<ParamValue<K>>;
export function adapterFor(name: ParamName): ParamAdapter {
	return PARAM_ADAPTERS.find((adapter) => adapter.matches(name)) ?? plainAdapter;
}
