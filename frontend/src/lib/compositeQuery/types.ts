import type { Query } from 'types/api/queryBuilder/queryBuilderData';

/** A query as a link holds it: whole blocks can be missing. */
export type SerializedQuery = Partial<Query>;

/** One way to write a query into URL params. */
export interface CompositeQueryAdapter {
	readonly name: string;
	encode(query: SerializedQuery): URLSearchParams;
	/** Whether the params hold a query written by this adapter, valid or not. */
	matches(params: URLSearchParams): boolean;
	/** The query as it was written, or null when it is missing or invalid. */
	decode(params: URLSearchParams): SerializedQuery | null;
}
