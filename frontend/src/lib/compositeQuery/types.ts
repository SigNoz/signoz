import type { Query } from 'types/api/queryBuilder/queryBuilderData';

/** One way to write a query into URL params. */
export interface CompositeQueryAdapter {
	readonly name: string;
	encode(query: Query): URLSearchParams;
	/** Whether the params hold a query written by this adapter, valid or not. */
	matches(params: URLSearchParams): boolean;
	/** The query as it was written, or null when it is missing or invalid. */
	decode(params: URLSearchParams): Query | null;
}
