import { initialQueriesMap } from 'constants/queryBuilder';
import { COMPOSITE_QUERY_KEY } from 'lib/compositeQuery/constants';
import { jsonAdapter } from 'lib/compositeQuery/adapters/json';
import { serialize } from 'lib/compositeQuery/serializer';
import { buildUrl } from 'lib/urlParams/url';
import { createSerializer, parseAsString } from 'nuqs';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

const EXPLORER = '/logs/logs-explorer';

function logsQueryWithFilter(expression: string): Query {
	const { builder } = initialQueriesMap.logs;
	return {
		...initialQueriesMap.logs,
		builder: {
			...builder,
			queryData: [{ ...builder.queryData[0], filter: { expression } }],
		},
	};
}

const URL_WRITERS: [writer: string, write: (query: Query) => string][] = [
	['the serializer', (query): string => buildUrl(EXPLORER, serialize(query))],
	[
		'an older version',
		(query): string => buildUrl(EXPLORER, jsonAdapter.encode(query)),
	],
	[
		'an older version, then by nuqs',
		(query): string =>
			createSerializer({ yAxisUnit: parseAsString })(
				buildUrl(EXPLORER, jsonAdapter.encode(query)),
				{ yAxisUnit: 'ms' },
			),
	],
	[
		'an older version, encoded twice',
		(query): string =>
			`${EXPLORER}?${new URLSearchParams({
				[COMPOSITE_QUERY_KEY]: encodeURIComponent(JSON.stringify(query)),
			})}`,
	],
];

const TRICKY_FILTERS = [
	"service.name = 'shop'",
	"http.url = '/a?b=1&c=2'",
	"http.url = '/a%20b'",
	"body LIKE '%error%'",
	"path='a+b'",
];

/** Adds a param as typed by a user, before the fragment. */
export function typeQueryParam(url: string, param: string): string {
	const [page, ...fragment] = url.split('#');
	const separator = page.includes('?') ? '&' : '?';
	return [`${page}${separator}${param}`, ...fragment].join('#');
}

/** Every way the logs explorer URL of a query can look when a user copies it. */
export const COPIED_EXPLORER_URLS = URL_WRITERS.flatMap(([writer, write]) =>
	TRICKY_FILTERS.map((filter) => ({
		writer,
		filter,
		query: logsQueryWithFilter(filter),
		url: write(logsQueryWithFilter(filter)),
	})),
);
