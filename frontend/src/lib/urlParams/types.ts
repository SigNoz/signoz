import type { QueryParams } from 'constants/query';
import type { SerializedQuery } from 'lib/compositeQuery/types';
import type { AppLocation } from 'lib/router/types';
import type {
	RUNTIME_PARAM_PREFIX,
	RUNTIME_PARAM_SUFFIXES,
} from 'lib/urlParams/constants';

/** Some table params get their name at runtime. */
export type RuntimeParamName =
	| `${typeof RUNTIME_PARAM_PREFIX}${string}`
	| `${string}${(typeof RUNTIME_PARAM_SUFFIXES)[number]}`;

export type ParamName = QueryParams | RuntimeParamName;

/** A param added here also needs its format in `PARAM_FORMATS`. The rest are strings. */
export interface ParamValueMap {
	[QueryParams.compositeQuery]: SerializedQuery;
}

export type ParamValue<K extends ParamName> = K extends keyof ParamValueMap
	? ParamValueMap[K]
	: string;

/** How a value is written in the URL. A param without a format is plain text. */
export enum ParamFormat {
	CompositeQuery = 'compositeQuery',
	Json = 'json',
	Base64Json = 'base64Json',
	String = 'string',
}

/** `null` removes a param. */
export type UrlParams = { [K in ParamName]?: ParamValue<K> | null };

export type UrlLocation = Pick<Location, 'pathname' | 'search' | 'hash'>;

export type ReadLocation = Pick<UrlLocation, 'search' | 'hash'>;

export interface MigratedUrl {
	target: string;
	/** `false` when `target` is the URL passed in. */
	changed: boolean;
}

export interface BuildUrlOptions {
	/** Defaults to the current page. */
	pathname?: string;
	/** The router's location. Defaults to the browser's. */
	location?: AppLocation;
}

export interface ParamAdapter<T = unknown> {
	matches(name: ParamName): boolean;
	/** `null` when the value is missing or broken. */
	read(name: ParamName, source: URLSearchParams): T | null;
	/** `true` even when the value is broken. */
	has(name: ParamName, source: URLSearchParams): boolean;
	write(name: ParamName, value: T, target: URLSearchParams): void;
	remove(name: ParamName, target: URLSearchParams): void;
}
