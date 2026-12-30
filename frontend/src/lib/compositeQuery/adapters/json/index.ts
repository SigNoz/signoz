import { createJsonAdapter } from 'lib/compositeQuery/adapters/createJsonAdapter';

/** `?compositeQuery=`, the format of links saved before the hash adapter. */
export const jsonAdapter = createJsonAdapter('json', 'query');
