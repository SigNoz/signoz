import {
	dehydrate,
	DehydratedState,
	hydrate,
	Query,
	QueryClient,
	QueryKey,
} from '@tanstack/react-query';
import getLocalStorageApi from 'api/browser/localstorage/get';
import setLocalStorageApi from 'api/browser/localstorage/set';
import { getGetGlobalConfigQueryKey } from 'api/generated/services/global';
import { getGetActiveLicenseQueryKey } from 'api/generated/services/licenses';
import { getGetMyUserQueryKey } from 'api/generated/services/users';
import { getGetHostsQueryKey } from 'api/generated/services/zeus';
import { LOCALSTORAGE } from 'constants/localStorage';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import {
	IsAdminPermission,
	IsEditorPermission,
	IsViewerPermission,
} from 'lib/authz/hooks/useAuthZ/legacy';

import { clearBootQueryCache } from './clear';

// Bump when the shape of a persisted response changes.
const BUSTER = '1';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const SAVE_DELAY_MS = 1000;

const BOOT_QUERY_KEYS: QueryKey[] = [
	getGetGlobalConfigQueryKey(),
	getGetMyUserQueryKey(),
	getGetActiveLicenseQueryKey(),
	getGetHostsQueryKey(),
	[REACT_QUERY_KEY.GET_FEATURES_FLAGS],
	['getAllUserPreferences', 'app-context'],
	['getOrgPreferences', 'app-context'],
	['authz', IsAdminPermission],
	['authz', IsEditorPermission],
	['authz', IsViewerPermission],
];

const BOOT_QUERY_HASHES = new Set(
	BOOT_QUERY_KEYS.map((key) => JSON.stringify(key)),
);

const isBootQuery = (query: Query): boolean =>
	BOOT_QUERY_HASHES.has(JSON.stringify(query.queryKey));

const isLoggedIn = (): boolean =>
	getLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN) === 'true';

interface StoredBootQueries {
	buster: string;
	timestamp: number;
	clientState: DehydratedState;
}

const restore = (queryClient: QueryClient): void => {
	const stored = getLocalStorageApi(LOCALSTORAGE.BOOT_QUERY_CACHE);
	if (!stored) {
		return;
	}
	try {
		const { buster, timestamp, clientState } = JSON.parse(
			stored,
		) as StoredBootQueries;
		if (buster === BUSTER && Date.now() - timestamp <= MAX_AGE_MS) {
			hydrate(queryClient, clientState);
			return;
		}
	} catch {
		// Falls through: an entry that cannot be read is dropped.
	}
	clearBootQueryCache();
};

const saveOnChange = (queryClient: QueryClient): void => {
	let timer: ReturnType<typeof setTimeout> | undefined;

	const save = (): void => {
		timer = undefined;
		// A save scheduled before a logout must not write the old session back.
		if (!isLoggedIn()) {
			return;
		}
		const stored: StoredBootQueries = {
			buster: BUSTER,
			timestamp: Date.now(),
			clientState: dehydrate(queryClient, {
				shouldDehydrateQuery: (query): boolean =>
					query.state.status === 'success' && isBootQuery(query),
				shouldDehydrateMutation: () => false,
			}),
		};
		setLocalStorageApi(LOCALSTORAGE.BOOT_QUERY_CACHE, JSON.stringify(stored));
	};

	queryClient.getQueryCache().subscribe((event) => {
		if (
			event.type === 'updated' &&
			event.action.type === 'success' &&
			isBootQuery(event.query)
		) {
			timer ??= setTimeout(save, SAVE_DELAY_MS);
		}
	});
};

/**
 * Refetches each restored entry the first time a component reads it. Staleness
 * is not enough: some boot calls opt out of refetching on mount.
 */
const refreshOnFirstUse = (queryClient: QueryClient): void => {
	const cache = queryClient.getQueryCache();
	const pending = new Set(
		cache
			.getAll()
			.filter((query) => isBootQuery(query) && query.state.data !== undefined),
	);

	if (pending.size === 0) {
		return;
	}

	const unsubscribe = cache.subscribe((event) => {
		if (
			event.type !== 'observerAdded' ||
			!pending.has(event.query) ||
			!event.query.isActive()
		) {
			return;
		}
		pending.delete(event.query);
		if (isLoggedIn()) {
			void queryClient.refetchQueries({
				predicate: (candidate) => candidate === event.query,
				type: 'active',
			});
		}
		if (pending.size === 0) {
			unsubscribe();
		}
	});
};

/**
 * Restores the session calls (user, license, flags, role, preferences) from the
 * last visit so the shell renders without waiting on them, then refreshes them.
 * Call before the first render.
 */
export const persistBootQueries = (queryClient: QueryClient): void => {
	if (isLoggedIn()) {
		restore(queryClient);
	} else {
		clearBootQueryCache();
	}
	refreshOnFirstUse(queryClient);
	saveOnChange(queryClient);
};

export { clearBootQueryCache };
