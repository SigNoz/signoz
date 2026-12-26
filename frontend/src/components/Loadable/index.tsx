import { lazy, useState } from 'react';
import { lazyRetry } from 'utils/lazyWithRetries';

import type { LazyComponent, LoadableComponent, LoadableImport } from './types';

/**
 * A lazy component that can be preloaded. A preloaded one renders without
 * suspending, so its fallback never flashes.
 */
function Loadable(importPath: LoadableImport): LoadableComponent {
	let loaded: LazyComponent | null = null;
	let preloading: Promise<void> | null = null;

	const Lazy = lazy(() => lazyRetry(() => importPath()));

	function LoadableRender(props: Record<string, unknown>): JSX.Element {
		// Fixed per instance: switching from `Lazy` to `loaded` would remount it.
		const [Component] = useState(() => loaded ?? Lazy);
		return <Component {...props} />;
	}

	const load = async (): Promise<void> => {
		try {
			loaded = (await importPath()).default;
		} catch {
			preloading = null;
		}
	};

	const preload = (): Promise<void> => {
		preloading ??= load();
		return preloading;
	};

	return Object.assign(LoadableRender, { preload });
}

export default Loadable;
