import { createParamAdapter } from 'lib/urlParams/adapters/createParamAdapter';
import { decodeJsonUpToTwice } from 'lib/urlParams/adapters/decodeJson';
import { PARAM_FORMATS } from 'lib/urlParams/constants';
import { isRuntimeParam } from 'lib/urlParams/isRuntimeParam';
import { ParamFormat } from 'lib/urlParams/types';

export const jsonAdapter = createParamAdapter<unknown>(
	(name) => PARAM_FORMATS[name] === ParamFormat.Json || isRuntimeParam(name),
	(value) => JSON.stringify(value),
	decodeJsonUpToTwice,
);
