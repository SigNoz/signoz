import { createJsonAdapter } from 'lib/compositeQuery/adapters/createJsonAdapter';

/** `#compositeQuery=`, so a long query never reaches a proxy's header limit. */
export const hashAdapter = createJsonAdapter('hash', 'fragment');
