import { decode, encode } from 'js-base64';
import { createParamAdapter } from 'lib/urlParams/adapters/createParamAdapter';
import { PARAM_FORMATS } from 'lib/urlParams/constants';
import { ParamFormat } from 'lib/urlParams/types';

export const base64JsonAdapter = createParamAdapter<unknown>(
	(name) => PARAM_FORMATS[name] === ParamFormat.Base64Json,
	(value) => encode(JSON.stringify(value)),
	(raw) => {
		try {
			return JSON.parse(decode(raw));
		} catch {
			return null;
		}
	},
);
