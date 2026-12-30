import {
	type HitResolver,
	HitKind,
	HitPriority,
	type SeriesHit,
} from './types';

/** The fallback every chart gets: the focused series, or on a synced cursor
 *  any series with a point under it. */
export const seriesHitResolver: HitResolver = {
	priority: HitPriority.Series,
	resolve(_u, cursor, state): SeriesHit | null {
		if (cursor.left < 0 || cursor.top < 0) {
			return null;
		}
		const { seriesIndex } = state.focus;
		if (seriesIndex != null) {
			return {
				kind: HitKind.Series,
				key: `series:${seriesIndex}`,
				data: { seriesIndex },
			};
		}
		if (cursor.viaSync && cursor.idxs.some((idx, i) => i > 0 && idx != null)) {
			return {
				kind: HitKind.Series,
				key: 'series:any',
				data: { seriesIndex: null },
			};
		}
		return null;
	},
};
