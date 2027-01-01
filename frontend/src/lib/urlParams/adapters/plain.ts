import { createParamAdapter } from 'lib/urlParams/adapters/createParamAdapter';

/** Matches every param, so it is the fallback. */
export const plainAdapter = createParamAdapter<string>(
	() => true,
	(value) => value,
	(raw) => raw,
);
