import type { Plugin } from 'vite';

const PRELOAD_HELPER_ID = '\0vite/preload-helper.js';

const PATCHES = [
	{
		from: 'promise = allSettled(deps.map((depString) => {',
		to: `const defer = window.deferPreload;
promise = allSettled(deps.map((depString) => {
const start = () => {`,
	},
	{
		from: '}).filter((p) => p !== void 0));',
		to: `};
return defer ? defer(start) : start();
}).filter((p) => p !== void 0));`,
	},
	{
		from: 'link.rel = isCss ? "stylesheet" : scriptRel;',
		// Chromium ignores fetchPriority on modulepreload links.
		to: `link.rel = isCss ? "stylesheet" : defer ? "preload" : scriptRel;
if (defer) link.fetchPriority = "low";`,
	},
	{
		// Importing before the files arrive asks for them again at high priority.
		from: 'if (isCss) return new Promise(',
		to: 'if (isCss || defer) return new Promise(',
	},
];

/**
 * Lets `runBackgroundPreload` hold back the files a dynamic import downloads.
 * Vite asks for all of them at once, at the priority of an API request, so over
 * HTTP/1.1 a background page fills every connection and a click waits for it.
 */
export function backgroundPreloadPlugin(): Plugin {
	return {
		name: 'signoz:background-preload',
		apply: 'build',
		transform: {
			filter: { id: /preload-helper/ },
			handler(code, id): string | undefined {
				if (id !== PRELOAD_HELPER_ID) {
					return undefined;
				}
				return PATCHES.reduce((patched, { from, to }) => {
					if (!patched.includes(from)) {
						throw new Error(
							`Vite's preload helper no longer contains "${from}". Update backgroundPreloadPlugin.`,
						);
					}
					return patched.replace(from, to);
				}, code);
			},
		},
	};
}
