import { enableHistorySync } from 'nuqs/adapters/react';

function isSamePage(url?: string | URL | null): boolean {
	if (!url) {
		return true;
	}
	const { href, pathname } = window.location;
	return new URL(url, href).pathname === pathname;
}

/**
 * nuqs batches its writes, and its history patch drops the batch on every
 * navigation. Only a page change should: a navigation that changes a param would
 * otherwise lose the ones written just before it.
 */
export function keepQueuedWritesOnSamePage(): void {
	const { history } = window;
	const keepPush = history.pushState.bind(history);
	const keepReplace = history.replaceState.bind(history);
	enableHistorySync();
	const dropPush = history.pushState.bind(history);
	const dropReplace = history.replaceState.bind(history);

	history.pushState = (state, title, url): void => {
		const write = isSamePage(url) ? keepPush : dropPush;
		write(state, title, url);
	};
	history.replaceState = (state, title, url): void => {
		const write = isSamePage(url) ? keepReplace : dropReplace;
		write(state, title, url);
	};
}
