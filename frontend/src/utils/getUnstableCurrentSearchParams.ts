/**
 * Reads the params in the address bar. `useLocation().search` (and
 * `useUrlQuery()`) holds the ones of the last render, so a callback that runs
 * after a navigation and before React renders it still sees the old ones.
 *
 * Use this to build a navigation target on top of the current params, otherwise
 * stale values get republished.
 */

/**
 * Test seam for the address bar this module reads.
 */
type SearchParamsGetter = () => URLSearchParams;
let getter: SearchParamsGetter = (): URLSearchParams =>
	new URLSearchParams(window.location.search);

/**
 * This function will return a fresh instance of URLSearchParams every time it's called.
 *
 * DO NOT USE IT FOR useEffect/useCallback dependencies, use Nuqs instead.
 */
export function getUnstableCurrentSearchParams(): URLSearchParams {
	return getter();
}

// Testing helpers
export function __setSearchParamsGetterForTest(fn: SearchParamsGetter): void {
	getter = fn;
}

export function __resetSearchParamsGetter(): void {
	getter = (): URLSearchParams => new URLSearchParams(window.location.search);
}
