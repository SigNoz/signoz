/** The one signal every query reads; `undefined` when they differ or there are none. */
export function toSharedSignal<T>(signals: T[]): T | undefined {
	return new Set(signals).size === 1 ? signals[0] : undefined;
}
