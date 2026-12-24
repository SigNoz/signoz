import type { ErrorEvent } from '@sentry/react';
import { AxiosError, isAxiosError } from 'axios';

export const SENTRY_IGNORE_ERRORS = [
	// A tab that outlived a deploy requests hashed assets the new build no longer
	// has. `lazyRetry` recovers by reloading once, so this class is not worth
	// reporting. The stylesheet message is Vite's own; the module ones are the
	// same failure worded differently by Chromium, Firefox and Safari. Safari
	// reports the MIME type one when the server answers the missing asset with
	// index.html.
	/Unable to preload CSS for/,
	/Failed to fetch dynamically imported module/,
	/error loading dynamically imported module/,
	/Importing a module script failed/,
	/is not a valid JavaScript MIME type/,
	// Thrown by the bundled posthog-js when its recorder script fails to load, so
	// its frames point at our own bundle and the URL check below misses it.
	/Called on script loaded before session recording is available/,
	// Thrown inside rrweb's StyleSheetMirror, bundled in posthog-js's recorder, so
	// its frames point at our own bundle too. Matched on the name alone because
	// Chrome, Firefox and Safari word the message differently.
	/styleIDMap/,
];

// Not UI bugs: 401/403 come from the session or role, ERR_NETWORK from a
// dropped connection.
export function isExpectedRequestFailure(error: unknown): boolean {
	if (!isAxiosError(error)) {
		return false;
	}
	const status = error.response?.status;
	return (
		error.code === AxiosError.ERR_NETWORK || status === 401 || status === 403
	);
}

const APP_ASSETS_PATH = '/assets/';
const ANONYMOUS_FILENAME = '<anonymous>';
const PUPPETEER_SCRIPT_PREFIX = 'pptr:';

// Frames without a position are `[native code]` or a browser builtin such as
// `JSON.parse (<anonymous>)`, which say nothing about the script that threw.
// A positioned `<anonymous>` throwing (last) frame is code loaded without a
// URL: the DevTools console, CDP, or an extension's `executeScript`. Puppeteer
// names the scripts it evaluates `pptr:…` instead. Sentry's own timer wrapper
// is bundled with the app, so checking for any app frame alone misses it.
export function isInjectedScriptError(event: ErrorEvent): boolean {
	const frames = (event.exception?.values ?? [])
		.flatMap((exception) => exception.stacktrace?.frames ?? [])
		.filter(
			(frame) => frame.filename && (frame.lineno != null || frame.colno != null),
		);

	const throwingFile = frames.at(-1)?.filename;
	if (!throwingFile) {
		return false;
	}

	return (
		throwingFile === ANONYMOUS_FILENAME ||
		throwingFile.startsWith(PUPPETEER_SCRIPT_PREFIX) ||
		!frames.some((frame) => frame.filename?.includes(APP_ASSETS_PATH))
	);
}

// PostHog's lazy recorder, the Pylon widget and Appcues.
const THIRD_PARTY_SCRIPT_URLS = [
	/^https?:\/\/[^/]+\.posthog\.com\//,
	/^https?:\/\/(?:[^/]+\.)?usepylon\.com\//,
	/^https?:\/\/(?:[^/]+\.)?appcues\.(?:com|net)\//,
];

// Checks every frame, not only the top one: a failed fetch from the recorder
// tops out in Sentry's own fetch wrapper, which is bundled with the app.
export function isThirdPartyScriptError(event: ErrorEvent): boolean {
	return (event.exception?.values ?? []).some((exception) =>
		(exception.stacktrace?.frames ?? []).some((frame) =>
			THIRD_PARTY_SCRIPT_URLS.some((url) => url.test(frame.filename ?? '')),
		),
	);
}
