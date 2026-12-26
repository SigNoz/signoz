import { preloadRoute } from './preloadRoute';

/** Over HTTP/1.1 the browser opens six connections to a host. */
const MAX_DOWNLOADS = 6;

const waiting: (() => void)[] = [];
let activeCount = 0;

function startNext(): void {
	if (activeCount < MAX_DOWNLOADS) {
		waiting.shift()?.();
	}
}

/**
 * Starts a file once fewer than six are in flight. A page someone opens
 * meanwhile fetches the files still waiting here itself, at full priority.
 */
function deferPreload(
	download: () => Promise<void> | undefined,
): Promise<void> {
	return new Promise((resolve, reject) => {
		waiting.push(() => {
			activeCount += 1;
			Promise.resolve(download())
				.then(resolve, reject)
				.finally(() => {
					activeCount -= 1;
					startNext();
				});
		});
		startNext();
	});
}

/**
 * Preloads a page nobody asked for yet, at low priority. `deferPreload` is read
 * while the imports start, which `preloadRoute` does before it first waits.
 */
export function runBackgroundPreload(path: string): Promise<void> {
	window.deferPreload = deferPreload;
	try {
		return preloadRoute(path);
	} finally {
		window.deferPreload = undefined;
	}
}
