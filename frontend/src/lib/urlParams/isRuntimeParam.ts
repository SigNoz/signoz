import {
	RUNTIME_PARAM_PREFIX,
	RUNTIME_PARAM_SUFFIXES,
} from 'lib/urlParams/constants';
import type { RuntimeParamName } from 'lib/urlParams/types';

export function isRuntimeParam(name: string): name is RuntimeParamName {
	return (
		name.startsWith(RUNTIME_PARAM_PREFIX) ||
		RUNTIME_PARAM_SUFFIXES.some((suffix) => name.endsWith(suffix))
	);
}
