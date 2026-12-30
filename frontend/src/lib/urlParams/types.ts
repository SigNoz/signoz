/** The params of a URL, by the place that holds them. */
export interface UrlParts {
	query: URLSearchParams;
	/** What follows `#`, in the same `key=value` format as the query. */
	fragment: URLSearchParams;
}
