import {
	applySerializedParams,
	clearSerializedParams,
	deserialize,
	hasSerializedQuery,
	serialize,
} from 'lib/compositeQuery/serializer';
import type { SerializedQuery } from 'lib/compositeQuery/types';
import { PARAM_FORMATS } from 'lib/urlParams/constants';
import { type ParamAdapter, ParamFormat } from 'lib/urlParams/types';

/** Not built with `createParamAdapter`: the serializer picks the keys. */
export const compositeQueryAdapter: ParamAdapter<SerializedQuery> = {
	matches: (name) => PARAM_FORMATS[name] === ParamFormat.CompositeQuery,
	read: (_name, source) => deserialize(source),
	has: (_name, source) => hasSerializedQuery(source),
	write: (_name, value, target) =>
		applySerializedParams(serialize(value), target),
	remove: (_name, target) => clearSerializedParams(target),
};
