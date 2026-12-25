import getLocalStorageKey from 'api/browser/localstorage/get';
import setLocalStorageKey from 'api/browser/localstorage/set';
import { LOCALSTORAGE } from 'constants/localStorage';
import {
	convertOldTimeToNewValidCustomTimeFormat,
	getDefaultOption,
	OLD_RELATIVE_TIME_VALUES,
} from 'container/TopNav/DateTimeSelectionV2/constants';
import type { Time } from 'container/TopNav/DateTimeSelectionV2/types';
import { isValidShortHandDateTimeFormat } from 'lib/getMinMax';

function readPersistedTimes(): Record<string, string> {
	const stored = getLocalStorageKey(LOCALSTORAGE.METRICS_TIME_IN_DURATION);
	try {
		return stored ? JSON.parse(stored) : {};
	} catch {
		return {};
	}
}

export function hasPersistedTimeForRoute(pathname: string): boolean {
	return Boolean(readPersistedTimes()[pathname]);
}

const isRelativeTime = (value: string): value is Time =>
	isValidShortHandDateTimeFormat(value);

/**
 * The relative range a page opens on when its URL names none, or undefined when
 * the last pick there was a custom range.
 */
export function getRelativeTimeForRoute(pathname: string): Time | undefined {
	const stored = readPersistedTimes()[pathname] ?? getDefaultOption(pathname);
	const relativeTime = OLD_RELATIVE_TIME_VALUES.includes(stored)
		? convertOldTimeToNewValidCustomTimeFormat(stored)
		: stored;
	return isRelativeTime(relativeTime) ? relativeTime : undefined;
}

/**
 * Updates the stored time duration for a route in localStorage.
 * Used by both DateTimeSelectionV2 (manual time pick) and useZoomOut (zoom out button).
 *
 * @param pathname - The route path (e.g. /infrastructure-monitoring/hosts)
 * @param value - The time value to store (preset string like '1w' or JSON string for custom range)
 */
export function persistTimeDurationForRoute(
	pathname: string,
	value: string,
): void {
	const preRoute = { ...readPersistedTimes(), [pathname]: value };
	setLocalStorageKey(
		LOCALSTORAGE.METRICS_TIME_IN_DURATION,
		JSON.stringify(preRoute),
	);
}
