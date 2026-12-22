import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';

import type { AnyThreshold, PanelAxesSlice } from '../../types/sections';
import { getQueryColumnKeys } from '../getQueryColumnKeys';
import { getTableColumnKeys } from '../getTableColumnKeys';
import { getPluginSlice, updatePluginSlice } from '../pluginSlice';
import { PRIMARY_AXIS_ID } from './constants';

/** A threshold naming a secondary axis that no longer exists moves to the primary axis. */
export function moveDanglingThresholdsToPrimary(
	thresholds: AnyThreshold[] | undefined,
	axes: Pick<PanelAxesSlice, 'secondary'> | undefined,
): AnyThreshold[] | undefined {
	const ids = new Set((axes?.secondary ?? []).map((axis) => axis.id));
	return thresholds?.map((threshold) =>
		'axisId' in threshold && threshold.axisId && !ids.has(threshold.axisId)
			? { ...threshold, axisId: PRIMARY_AXIS_ID }
			: threshold,
	);
}

/**
 * Drops series keys the queries no longer produce from every secondary axis. A disabled
 * query still exists, so its keys stay. Keys are left alone when a ClickHouse SQL or
 * PromQL query makes them unknowable before a run.
 */
export function pruneSecondaryAxisSeries(
	spec: DashboardtypesPanelSpecDTO,
): DashboardtypesPanelSpecDTO {
	const axes = getPluginSlice<PanelAxesSlice>(spec, 'axes');
	if (!axes?.secondary?.length || !getQueryColumnKeys(spec.queries ?? [])) {
		return spec;
	}
	const knownKeys = new Set(
		getTableColumnKeys(spec.queries ?? [], { includeDisabled: true }),
	);
	return updatePluginSlice(spec, 'axes', {
		...axes,
		secondary: axes.secondary.map((axis) => ({
			...axis,
			series: axis.series.filter((key) => knownKeys.has(key)),
		})),
	});
}
