import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { loadNamespaces } from 'i18next';
import { isSavingData } from 'utils/isSavingData';

import { runBackgroundPreload } from './runBackgroundPreload';

const BUSY_RETRY_MS = 250;
/** Translation files the preloaded pages read. */
const NAV_NAMESPACES = ['channels', 'common', 'dashboard', 'services', 'trace'];

/**
 * Downloads pages one at a time while the browser and the network are idle, so
 * the first visit to each opens as fast as a repeat one.
 */
export function usePreloadRoutes(paths: string[]): void {
	const queryClient = useQueryClient();
	const joinedPaths = paths.join(',');

	useEffect(() => {
		// Safari has no requestIdleCallback.
		if (!joinedPaths || !('requestIdleCallback' in window) || isSavingData()) {
			return undefined;
		}
		const queue = joinedPaths.split(',');
		let idleHandle = 0;
		let retryTimer = 0;
		let isStopped = false;

		const schedule = (): void => {
			if (!isStopped && queue.length > 0) {
				idleHandle = window.requestIdleCallback(preloadNext);
			}
		};
		const preloadNext = (): void => {
			if (queryClient.isFetching() > 0) {
				retryTimer = window.setTimeout(schedule, BUSY_RETRY_MS);
				return;
			}
			const next = queue.shift();
			if (next) {
				void runBackgroundPreload(next).then(schedule);
			}
		};

		void loadNamespaces(NAV_NAMESPACES);
		schedule();
		return (): void => {
			isStopped = true;
			window.cancelIdleCallback(idleHandle);
			window.clearTimeout(retryTimer);
		};
	}, [joinedPaths, queryClient]);
}
