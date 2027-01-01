import type { ParamAdapter, ParamName } from 'lib/urlParams/types';

/** For a value held in one key, named after the param. */
export function createParamAdapter<T>(
	matches: (name: ParamName) => boolean,
	encode: (value: T) => string,
	decode: (raw: string) => T | null,
): ParamAdapter<T> {
	return {
		matches,
		read: (name, source): T | null => {
			const raw = source.get(name);
			return raw === null ? null : decode(raw);
		},
		has: (name, source): boolean => source.has(name),
		write: (name, value, target): void => target.set(name, encode(value)),
		remove: (name, target): void => target.delete(name),
	};
}
