import type uPlot from 'uplot';

import type { ExtendedSeries } from '../../config/types';
import { getCommonGroupByKeys, matchSyncedSeries } from '../sync';
import { type SyncMeta, SyncTooltipFilterMode } from '../types';

function series(
	entries: Array<{ metric: Record<string, string>; show?: boolean }>,
): uPlot.Series[] {
	return [
		{ label: 'time' },
		...entries.map((entry): ExtendedSeries => ({
			label: entry.metric.service,
			metric: entry.metric,
			show: entry.show,
		})),
	];
}

const byService: SyncMeta = {
	yAxisUnit: 'ms',
	groupByPerQuery: { A: [{ key: 'service' }] },
};

describe('getCommonGroupByKeys', () => {
	it('returns the keys both panels group by, and nothing when either has none', () => {
		expect(
			getCommonGroupByKeys(
				{ A: [{ key: 'service' }, { key: 'method' }] },
				{ B: [{ key: 'method' }, { key: 'region' }] },
			),
		).toStrictEqual(['method']);
		expect(getCommonGroupByKeys({ A: [{ key: 'service' }] }, {})).toStrictEqual(
			[],
		);
	});
});

describe('matchSyncedSeries', () => {
	const receiverSeries = series([
		{ metric: { service: 'frontend' } },
		{ metric: { service: 'checkout' } },
		{ metric: { service: 'frontend' }, show: false },
	]);

	it('matches the visible receiver series on the shared keys and focuses the first', () => {
		expect(
			matchSyncedSeries({
				sourceMeta: byService,
				sourceLabels: { service: 'frontend' },
				receiverMeta: byService,
				receiverSeries,
				commonKeys: ['service'],
			}),
		).toStrictEqual({
			show: true,
			matchedSeries: [1],
			focusIndex: 1,
			showYCrosshair: true,
		});
	});

	it('hides the receiver tooltip when every match is hidden in the legend', () => {
		const result = matchSyncedSeries({
			sourceMeta: byService,
			sourceLabels: { service: 'payments' },
			receiverMeta: byService,
			receiverSeries,
			commonKeys: ['service'],
		});
		expect(result.show).toBe(false);
		expect(result.matchedSeries).toStrictEqual([]);
		expect(result.focusIndex).toBeNull();
	});

	it('hides it when the panels share no group-by key or nothing is focused at the source', () => {
		expect(
			matchSyncedSeries({
				sourceMeta: byService,
				sourceLabels: { service: 'frontend' },
				receiverMeta: byService,
				receiverSeries,
				commonKeys: [],
			}).show,
		).toBe(false);
		expect(
			matchSyncedSeries({
				sourceMeta: byService,
				sourceLabels: null,
				receiverMeta: byService,
				receiverSeries,
				commonKeys: ['service'],
			}).show,
		).toBe(false);
	});

	it('in All mode keeps the tooltip and applies no filter when nothing matches', () => {
		expect(
			matchSyncedSeries({
				sourceMeta: byService,
				sourceLabels: { service: 'payments' },
				receiverMeta: { ...byService, filterMode: SyncTooltipFilterMode.All },
				receiverSeries,
				commonKeys: ['service'],
			}),
		).toStrictEqual({
			show: true,
			matchedSeries: null,
			focusIndex: null,
			showYCrosshair: true,
		});
	});

	it('hides the horizontal crosshair when the units differ', () => {
		expect(
			matchSyncedSeries({
				sourceMeta: byService,
				sourceLabels: { service: 'frontend' },
				receiverMeta: { ...byService, yAxisUnit: 'bytes' },
				receiverSeries,
				commonKeys: ['service'],
			}).showYCrosshair,
		).toBe(false);
	});
});
