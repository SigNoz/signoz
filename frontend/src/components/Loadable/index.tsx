import { ComponentType, lazy, LazyExoticComponent } from 'react';
import { lazyRetry } from 'utils/lazyWithRetries';

type LazyModule<P> = { default: ComponentType<P> };

function Loadable<P>(
	importPath: () => Promise<LazyModule<P>>,
): LazyExoticComponent<ComponentType<P>> {
	return lazy(() =>
		lazyRetry(async () => {
			const module = await importPath();
			// A broken chunk can load without its exports.
			if (!module?.default) {
				throw new Error('Lazy module has no default export');
			}
			return module;
		}),
	);
}

export default Loadable;
