import type { ComponentType } from 'react';

export type LazyComponent = ComponentType<Record<string, unknown>>;

export type LoadableImport = () => Promise<{ default: LazyComponent }>;

export type LoadableComponent = LazyComponent & {
	/**
	 * Downloads the chunk ahead of the render. A failure is dropped: the render
	 * imports again and handles it.
	 */
	preload: () => Promise<void>;
};
