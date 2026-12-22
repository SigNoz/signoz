import { COMPOSITE_QUERY_KEY } from 'lib/compositeQuery/constants';
import type { CompositeQueryAdapter } from 'lib/compositeQuery/types';
import { isPlainObject } from 'lodash-es';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

function parseJson(raw: string): unknown {
	try {
		return JSON.parse(raw);
	} catch {
		// Older links are encoded twice, and URLSearchParams undoes only one.
		return JSON.parse(decodeURIComponent(raw.replace(/\+/g, ' ')));
	}
}

export const jsonAdapter: CompositeQueryAdapter = {
	name: 'json',
	encode: (query) =>
		new URLSearchParams({ [COMPOSITE_QUERY_KEY]: JSON.stringify(query) }),
	matches: (params) => !!params.get(COMPOSITE_QUERY_KEY),
	decode: (params) => {
		const raw = params.get(COMPOSITE_QUERY_KEY);
		if (!raw) {
			return null;
		}

		try {
			const parsed = parseJson(raw);
			return isPlainObject(parsed) ? (parsed as Query) : null;
		} catch {
			return null;
		}
	},
};
