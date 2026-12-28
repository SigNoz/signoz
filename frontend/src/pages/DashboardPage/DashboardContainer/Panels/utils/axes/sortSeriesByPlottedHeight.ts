import type { DashboardtypesAxesDTO } from 'api/generated/services/sigNoz.schemas';
import { PRIMARY_SCALE_KEY } from 'lib/uPlotV2/constants';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import type { PanelSeries } from '../../../queryV5/types';
import { sortSeriesByMeanDesc } from '../sortSeriesByMean';
import { resolveSeriesScaleKeys, secondaryScaleKey } from './resolveAxes';

const seriesMax = (series: PanelSeries): number =>
	series.values.reduce(
		(max, point) =>
			Number.isFinite(point.value) ? Math.max(max, point.value) : max,
		0,
	);

/**
 * `sortSeriesByMeanDesc` for a panel with secondary axes: each mean is taken as a
 * share of its axis's range (its data, or its soft max when higher), so uPlot paints the series that reaches highest on
 * its own axis first and the shorter ones over it, whichever axis they are on.
 */
export function sortSeriesByPlottedHeight(
	series: PanelSeries[],
	builderQueries: BuilderQuery[],
	axes: DashboardtypesAxesDTO | undefined,
): PanelSeries[] {
	if (!axes?.secondary?.length) {
		return sortSeriesByMeanDesc(series);
	}
	const scaleKeys = resolveSeriesScaleKeys(series, builderQueries, axes);
	const scaleKeyOf = new Map(
		series.map((entry, index) => [entry, scaleKeys[index]]),
	);
	// An axis reaches at least its soft max, so a series under it plots shorter.
	const rangeByScale = new Map<string, number>([
		[PRIMARY_SCALE_KEY, axes.softMax ?? 0],
		...axes.secondary.map((axis): [string, number] => [
			secondaryScaleKey(axis.id),
			axis.softMax ?? 0,
		]),
	]);
	series.forEach((entry) => {
		const scaleKey = scaleKeyOf.get(entry) ?? '';
		rangeByScale.set(
			scaleKey,
			Math.max(rangeByScale.get(scaleKey) ?? 0, seriesMax(entry)),
		);
	});
	return sortSeriesByMeanDesc(
		series,
		(entry) => rangeByScale.get(scaleKeyOf.get(entry) ?? '') ?? 0,
	);
}
