import {
	type DashboardtypesAxesDTO,
	type DashboardtypesAxisThresholdDTO,
	type DashboardtypesPanelSpecDTO,
	DashboardtypesThresholdAxisDTO,
} from 'api/generated/services/sigNoz.schemas';

import { getQueryColumnKeys } from '../getQueryColumnKeys';
import { getTableColumnKeys } from '../getTableColumnKeys';

const SCATTER_THRESHOLD_AXES = new Set<string>(
	Object.values(DashboardtypesThresholdAxisDTO),
);

/**
 * A threshold naming a secondary axis that no longer exists moves to the primary axis.
 * Scatter's `x`/`y` name its own axes and stay.
 */
export function dropDanglingThresholdAxes(
	thresholds: DashboardtypesAxisThresholdDTO[] | null | undefined,
	axes: DashboardtypesAxesDTO | undefined,
): DashboardtypesAxisThresholdDTO[] | null | undefined {
	if (!thresholds?.length) {
		return thresholds;
	}
	const ids = new Set((axes?.secondary ?? []).map((axis) => axis.id));
	return thresholds.map((threshold) =>
		threshold.axis &&
		!ids.has(threshold.axis) &&
		!SCATTER_THRESHOLD_AXES.has(threshold.axis)
			? { ...threshold, axis: '' }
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
	const pluginSpec = spec.plugin.spec as { axes?: DashboardtypesAxesDTO };
	const secondary = pluginSpec.axes?.secondary;
	if (!secondary?.length) {
		return spec;
	}
	if (!getQueryColumnKeys(spec.queries ?? [])) {
		return spec;
	}
	const knownKeys = new Set(
		getTableColumnKeys(spec.queries ?? [], { includeDisabled: true }),
	);
	const pruned = secondary.map((axis) => ({
		...axis,
		series: (axis.series ?? []).filter((key) => knownKeys.has(key)),
	}));
	return {
		...spec,
		plugin: {
			...spec.plugin,
			spec: { ...pluginSpec, axes: { ...pluginSpec.axes, secondary: pruned } },
		} as DashboardtypesPanelSpecDTO['plugin'],
	};
}
