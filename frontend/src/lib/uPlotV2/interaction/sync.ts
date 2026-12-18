import type uPlot from 'uplot';

import type { ExtendedSeries } from '../config/types';
import { type SyncMeta, type SyncState, SyncTooltipFilterMode } from './types';

function collectGroupByKeys(
	groupByPerQuery: SyncMeta['groupByPerQuery'],
): Set<string> {
	const keys = new Set<string>();
	for (const groupBy of Object.values(groupByPerQuery ?? {})) {
		for (const dim of groupBy) {
			keys.add(dim.key);
		}
	}
	return keys;
}

/** The dimension keys both panels group by. Empty means no overlap. */
export function getCommonGroupByKeys(
	a: SyncMeta['groupByPerQuery'],
	b: SyncMeta['groupByPerQuery'],
): string[] {
	const aKeys = collectGroupByKeys(a);
	const bKeys = collectGroupByKeys(b);
	return [...aKeys].filter((key) => bKeys.has(key));
}

/** 1-based indexes of the visible series whose labels match the source's on every common key. */
export function findMatchingSeriesIndexes(
	series: uPlot.Series[],
	sourceLabels: Record<string, string>,
	commonKeys: string[],
): number[] {
	const matches: number[] = [];
	for (let i = 1; i < series.length; i += 1) {
		const { metric, show } = series[i] as ExtendedSeries;
		if (
			show !== false &&
			metric != null &&
			commonKeys.every((key) => metric[key] === sourceLabels[key])
		) {
			matches.push(i);
		}
	}
	return matches;
}

export interface SyncMatchArgs {
	sourceMeta: SyncMeta | undefined;
	/** The source's focused series labels; null when nothing is focused there. */
	sourceLabels: Record<string, string> | null;
	receiverMeta: SyncMeta | undefined;
	receiverSeries: uPlot.Series[];
	commonKeys: string[];
}

export interface SyncMatch extends SyncState {
	/** The receiver series to focus, for the dimming; null for none. */
	focusIndex: number | null;
	/** Only a comparable unit earns the horizontal crosshair. */
	showYCrosshair: boolean;
}

/** Shared, so an unchanged miss is the same array and subscribers skip it. */
const NO_MATCHES: number[] = [];

/** The cursor-sync TDD's receiver rules, as one pure function. */
export function matchSyncedSeries({
	sourceMeta,
	sourceLabels,
	receiverMeta,
	receiverSeries,
	commonKeys,
}: SyncMatchArgs): SyncMatch {
	const showYCrosshair = sourceMeta?.yAxisUnit === receiverMeta?.yAxisUnit;
	const filterMode = receiverMeta?.filterMode ?? SyncTooltipFilterMode.Filtered;
	const noMatch: SyncMatch =
		filterMode === SyncTooltipFilterMode.All
			? { show: true, matchedSeries: null, focusIndex: null, showYCrosshair }
			: {
					show: false,
					matchedSeries: NO_MATCHES,
					focusIndex: null,
					showYCrosshair,
				};

	if (commonKeys.length === 0 || sourceLabels == null) {
		return noMatch;
	}
	const matched = findMatchingSeriesIndexes(
		receiverSeries,
		sourceLabels,
		commonKeys,
	);
	if (matched.length === 0) {
		return noMatch;
	}
	return {
		show: true,
		matchedSeries: matched,
		focusIndex: matched[0],
		showYCrosshair,
	};
}
