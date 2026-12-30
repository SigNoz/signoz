import getSessionStorageApi from 'api/browser/sessionstorage/get';
import setSessionStorageApi from 'api/browser/sessionstorage/set';
import { SESSIONSTORAGE } from 'constants/sessionStorage';

const RELOAD_COOLDOWN_MS = 5 * 60 * 1000;
const RELOAD_TIMEOUT_MS = 10 * 1000;

let pendingReload: Promise<void> | null = null;

function hasReloadedRecently(): boolean {
	const reloadedAt = Number(
		getSessionStorageApi(SESSIONSTORAGE.LAZY_RELOADED_AT),
	);
	return Date.now() - reloadedAt < RELOAD_COOLDOWN_MS;
}

// Settles only when the page outlives the reload, e.g. the user cancels a
// "Leave site?" prompt.
function reloadOnce(): Promise<void> {
	if (pendingReload) {
		return pendingReload;
	}

	// The reload is once-only only if its time persists, so a failed write
	// (sessionStorage blocked in an iframe, storage disabled) must not reload at
	// all: it would loop forever.
	if (
		hasReloadedRecently() ||
		!setSessionStorageApi(SESSIONSTORAGE.LAZY_RELOADED_AT, String(Date.now()))
	) {
		return Promise.resolve();
	}

	pendingReload = new Promise((resolve) => {
		setTimeout(() => {
			pendingReload = null;
			resolve();
		}, RELOAD_TIMEOUT_MS);
	});
	window.location.reload();
	return pendingReload;
}

// A stale chunk reference right after a deploy self-heals: one reload pulls a
// fresh index.html with the new hashed asset names. The import stays pending
// during that reload, so callers keep showing their loading state.
export const lazyRetry = <T>(componentImport: () => Promise<T>): Promise<T> =>
	componentImport().catch(async (error) => {
		await reloadOnce();
		throw error;
	});
