import { createParamAdapter } from 'lib/urlParams/adapters/createParamAdapter';

/** Matches every param, so it has to be tried last. */
export const plainAdapter = createParamAdapter<string>(
	() => true,
	(value) => value,
	(raw) => raw,
);
