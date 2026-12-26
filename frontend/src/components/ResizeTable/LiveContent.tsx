import type { ReactNode } from 'react';
import { createStore, type StoreApi, useStore } from 'zustand';

/** A new `version` re-renders every `LiveContent` of the table. */
type ContentStore = StoreApi<{ version: object }>;

export const createContentStore = (version: object): ContentStore =>
	createStore(() => ({ version }));

/**
 * Cell or header content that follows the current columns. The table memoizes
 * its rows on their data, so a `render` that closes over other state would go stale.
 */
export function LiveContent({
	store,
	render,
}: {
	store: ContentStore;
	render: () => ReactNode;
}): JSX.Element {
	useStore(store, (state) => state.version);
	return <>{render()}</>;
}
