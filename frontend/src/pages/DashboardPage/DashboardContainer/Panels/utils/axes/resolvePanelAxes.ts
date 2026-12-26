import type { DashboardtypesTimeSeriesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import type { PanelSeries } from '../../../queryV5/types';
import {
	buildScaleKeyByColumnKey,
	resolveAxes,
	resolveSeriesScaleKey,
} from './resolveAxes';
import type { ResolvedAxis } from './types';

interface ResolvePanelAxesArgs {
	/** The spec fields TimeSeries, Area and Bar share. */
	spec: Pick<
		DashboardtypesTimeSeriesPanelSpecDTO,
		'axes' | 'formatting' | 'thresholds'
	>;
	series: PanelSeries[];
	builderQueries: BuilderQuery[];
}

interface PanelAxes {
	axes: ResolvedAxis[];
	/** Each series's scale key, aligned with `series`. */
	scaleKeyOfSeries: string[];
}

/** A time chart's Y axes, and the one each of its series is drawn on. */
export function resolvePanelAxes({
	spec,
	series,
	builderQueries,
}: ResolvePanelAxesArgs): PanelAxes {
	const scaleKeyByColumnKey = buildScaleKeyByColumnKey(spec.axes);
	const scaleKeyOfSeries = series.map((entry) =>
		resolveSeriesScaleKey(entry, builderQueries, scaleKeyByColumnKey),
	);
	const axes = resolveAxes({
		axes: spec.axes,
		unit: spec.formatting?.unit,
		decimalPrecision: spec.formatting?.decimalPrecision,
		thresholds: spec.thresholds,
		usedScaleKeys: new Set(scaleKeyOfSeries),
	});
	return { axes, scaleKeyOfSeries };
}
