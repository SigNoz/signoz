import { useCallback, useRef } from 'react';

type Callback<Args extends unknown[], Result> = (...args: Args) => Result;

/**
 * Returns one function for the component's lifetime that calls the latest
 * `callback`, so an inline one does not defeat the memo of what receives it.
 * Only for functions whose result does not decide what the receiver renders.
 */
export function useStableCallback<Args extends unknown[], Result>(
	callback: Callback<Args, Result>,
): Callback<Args, Result>;
export function useStableCallback<Args extends unknown[], Result>(
	callback: Callback<Args, Result> | undefined,
): Callback<Args, Result | undefined> | undefined;
export function useStableCallback<Args extends unknown[], Result>(
	callback: Callback<Args, Result> | undefined,
): Callback<Args, Result | undefined> | undefined {
	const latest = useRef(callback);
	latest.current = callback;

	const stable = useCallback(
		(...args: Args): Result | undefined => latest.current?.(...args),
		[],
	);

	return callback ? stable : undefined;
}
