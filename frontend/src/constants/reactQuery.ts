/**
 * Maximum number of retries for a failed react-query request before giving up.
 * Used as the upper bound in the default `retry` predicate:
 *   `return failureCount < MAX_QUERY_RETRIES;`
 *
 * This retries up to 3 times (4 attempts total including the initial request).
 */
export const MAX_QUERY_RETRIES = 3;

/** For field metadata, which changes far less often than pages are visited. */
export const FIELD_METADATA_STALE_TIME_MS = 5 * 60 * 1000;
