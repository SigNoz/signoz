import { toFragmentKey } from 'lib/urlParams/fragmentKey';
import {
	useQueryState,
	type UseQueryStateOptions,
	type UseQueryStateReturn,
} from 'nuqs';

/**
 * `useQueryState` for a param kept after `#`, which the browser never sends to
 * the server. For params too long for a proxy's header limit.
 */
export function useFragmentState<T>(
	key: string,
	options: UseQueryStateOptions<T> & { defaultValue: T },
): UseQueryStateReturn<NonNullable<T>, T>;
export function useFragmentState<T>(
	key: string,
	options: UseQueryStateOptions<T>,
): UseQueryStateReturn<NonNullable<T>, undefined>;
export function useFragmentState<T>(
	key: string,
	options: UseQueryStateOptions<T>,
): UseQueryStateReturn<NonNullable<T>, undefined> {
	return useQueryState(toFragmentKey(key), options);
}
