import { useCallback, useRef } from 'react';
import { useLatest } from 'react-use';
import { isEqual } from 'lodash-es';

/**
 * Keeps one chart config across renders until its structure changes.
 *
 * A uPlot config builder carries hook closures and plugins, and the tooltip, legend
 * and stacking layers register their own hooks on the builder instance. A new builder
 * therefore always means a new plot. Building it from `structure` alone (spec, theme,
 * timezone, panel mode, sync prefs, series identity: anything that changes what is
 * drawn, not where) lets a data refresh reach the existing plot through `setData`
 * instead of tearing it down. `structure` is compared by value.
 */
export function useStableChartConfig<T>(build: () => T, structure: unknown): T {
	const ref = useRef<{ structure: unknown; config: T } | null>(null);
	if (ref.current === null || !isEqual(ref.current.structure, structure)) {
		ref.current = { structure, config: build() };
	}
	return ref.current.config;
}

/**
 * A callback with a stable identity that always calls the latest `fn`, so a config
 * kept by `useStableChartConfig` can capture it without going stale. Presence still
 * counts: `undefined` in, `undefined` out.
 */
export function useStableCallback<A extends unknown[]>(
	fn: ((...args: A) => void) | undefined,
): ((...args: A) => void) | undefined {
	const latest = useLatest(fn);
	const stable = useCallback(
		(...args: A): void => latest.current?.(...args),
		[latest],
	);
	return fn ? stable : undefined;
}
