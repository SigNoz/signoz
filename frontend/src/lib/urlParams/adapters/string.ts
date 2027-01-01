import { createParamAdapter } from 'lib/urlParams/adapters/createParamAdapter';
import { decodeJson } from 'lib/urlParams/adapters/decodeJson';
import { PARAM_FORMATS } from 'lib/urlParams/constants';
import { ParamFormat } from 'lib/urlParams/types';

/**
 * A plain `abc` is as valid as `"abc"`, so a value that is not a JSON string is
 * returned as it is.
 */
export const stringAdapter = createParamAdapter<string>(
	(name) => PARAM_FORMATS[name] === ParamFormat.String,
	(value) => JSON.stringify(value),
	(raw) => {
		const parsed = decodeJson(raw);
		return typeof parsed === 'string' ? parsed : raw;
	},
);
