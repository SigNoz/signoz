import { deserialize } from 'lib/compositeQuery/serializer';
import type { SerializedQuery } from 'lib/compositeQuery/types';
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
export function readCompleteQuery(params: URLSearchParams): Query {
	const query = deserialize(params);
	if (!isCompleteQuery(query)) {
		throw new Error(`No complete query in ${params.toString()}`);
	}
	return query;
}
