import { QueryParams } from 'constants/query';
import {
	ParamFormat,
	type ParamName,
	type ParamValueMap,
} from 'lib/urlParams/types';

export const RUNTIME_PARAM_PREFIX = 'orderBy_';
export const RUNTIME_PARAM_SUFFIXES = ['_order_by', '_expanded'] as const;

// `satisfies` requires exactly the params typed in `ParamValueMap`.
export const PARAM_FORMATS: Partial<Record<ParamName, ParamFormat>> = {
	[QueryParams.compositeQuery]: ParamFormat.CompositeQuery,
} satisfies Record<keyof ParamValueMap, ParamFormat>;

export const FRAGMENT_PARAMS: readonly ParamName[] = [];
