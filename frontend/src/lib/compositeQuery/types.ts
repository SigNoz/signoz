import type { UrlParts } from 'lib/urlParams/types';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

/** A query as a link holds it: whole blocks can be missing. */
export type SerializedQuery = Partial<Query>;

/** One way to write a query into a URL, in the query or the fragment. */
export interface CompositeQueryAdapter {
	readonly name: string;
	encode(query: SerializedQuery): UrlParts;
	/** Whether the URL holds a query written by this adapter, valid or not. */
	matches(url: UrlParts): boolean;
	/** The query as it was written, or null when it is missing or invalid. */
	decode(url: UrlParts): SerializedQuery | null;
	/** Removes every param this adapter wrote, even for an invalid query. */
	clear(url: UrlParts): void;
}
