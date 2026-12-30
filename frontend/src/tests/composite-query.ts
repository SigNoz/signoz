import { deserialize } from 'lib/compositeQuery/serializer';
import type { SerializedQuery } from 'lib/compositeQuery/types';
import type { UrlParts } from 'lib/urlParams/types';
import { buildUrl } from 'lib/urlParams/url';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

function isCompleteQuery(query: SerializedQuery | null): query is Query {
	return !!(
		query?.id &&
		query.queryType &&
		query.builder &&
		query.promql &&
		query.clickhouse_sql
	);
}

/** Reads the query the app wrote to the URL; throws when a block is missing. */
export function readCompleteQuery(url: UrlParts): Query {
	const query = deserialize(url);
	if (!isCompleteQuery(query)) {
		throw new Error(`No complete query in ${buildUrl('', url)}`);
	}
	return query;
}
