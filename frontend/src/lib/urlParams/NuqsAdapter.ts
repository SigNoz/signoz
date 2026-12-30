import { keepQueuedWritesOnSamePage } from 'lib/urlParams/keepQueuedWritesOnSamePage';
import { useNuqsRouterAdapter } from 'lib/urlParams/useNuqsRouterAdapter';
import { unstable_createAdapterProvider } from 'nuqs/adapters/custom';

keepQueuedWritesOnSamePage();

/**
 * Makes nuqs write through the router. nuqs's own react-router adapter writes to
 * `window.history` behind it, which leaves the router's location stale.
 */
export const NuqsAdapter = unstable_createAdapterProvider(useNuqsRouterAdapter);
