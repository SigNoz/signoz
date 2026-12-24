import { useGlobalTimeStoreApi } from 'store/globalTime';
import {
	defaultGlobalTimeStore,
	type GlobalTimeStoreApi,
} from 'store/globalTime/globalTimeStore';

/** The time store of the `GlobalTimeProvider` the dashboard is mounted in; null on the page's own time. */
export function useHostTimeStore(): GlobalTimeStoreApi | null {
	const store = useGlobalTimeStoreApi();
	return store === defaultGlobalTimeStore ? null : store;
}
