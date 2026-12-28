import {
	type DashboardtypesPanelSpecDTO,
	Querybuildertypesv5QueryEnvelopeClickHouseSQLDTOType,
} from 'api/generated/services/sigNoz.schemas';

import { isThresholdUnitIncompatible } from '../../../PanelEditor/ConfigPane/sections/ThresholdsSection/thresholdUnitCategories';
import { toQueryEnvelopes } from '../../../queryV5/buildQueryRangeRequest';
import type {
	AnyThreshold,
	PanelAxesSlice,
	PanelFormattingSlice,
} from '../../types/sections';
import { getTableColumnKeys } from '../getTableColumnKeys';
import { getPluginSlice, updatePluginSlice } from '../pluginSlice';
import { PRIMARY_AXIS_ID } from './constants';

/**
 * A threshold naming a secondary axis that `axes` no longer has moves to the primary axis,
 * carrying the unit it was read in. One whose unit is incompatible with the primary
 * axis's is dropped, since its line would mark an unrelated value. An unset threshold unit is
 * the removed axis's, so pass the `spec` from before the change.
 */
export function reassignDanglingThresholds(
	spec: DashboardtypesPanelSpecDTO,
	thresholds: AnyThreshold[] | undefined,
	axes: Pick<PanelAxesSlice, 'secondary'> | undefined,
): AnyThreshold[] | undefined {
	const axisIds = new Set((axes?.secondary ?? []).map((axis) => axis.id));
	const previousAxes =
		getPluginSlice<PanelAxesSlice>(spec, 'axes')?.secondary ?? [];
	const primaryUnit = getPluginSlice<PanelFormattingSlice>(
		spec,
		'formatting',
	)?.unit;

	return thresholds?.flatMap((threshold): AnyThreshold[] => {
		if (
			!('axisId' in threshold) ||
			!threshold.axisId ||
			axisIds.has(threshold.axisId)
		) {
			return [threshold];
		}
		const unit =
			threshold.unit ||
			previousAxes.find((axis) => axis.id === threshold.axisId)?.unit;
		return isThresholdUnitIncompatible(unit, primaryUnit)
			? []
			: [{ ...threshold, axisId: PRIMARY_AXIS_ID, ...(unit && { unit }) }];
	});
}

/** Writes the `axes` slice, reassigning the thresholds of the axes it removes. */
export function updateAxesSlice(
	spec: DashboardtypesPanelSpecDTO,
	axes: PanelAxesSlice,
): DashboardtypesPanelSpecDTO {
	const thresholds = getPluginSlice<AnyThreshold[]>(spec, 'thresholds');
	const next = updatePluginSlice(spec, 'axes', axes);
	return thresholds?.length
		? updatePluginSlice(
				next,
				'thresholds',
				reassignDanglingThresholds(spec, thresholds, axes),
			)
		: next;
}

/**
 * Drops series keys the queries no longer produce from every secondary axis, then the axes
 * left without a series, which the API rejects. A disabled query still exists, so its keys
 * stay. Keys are left alone when a ClickHouse SQL query makes them unknowable before a run.
 */
export function pruneSecondaryAxes(
	spec: DashboardtypesPanelSpecDTO,
): DashboardtypesPanelSpecDTO {
	const axes = getPluginSlice<PanelAxesSlice>(spec, 'axes');
	if (!axes?.secondary?.length) {
		return spec;
	}
	const hasClickHouseQuery = toQueryEnvelopes(spec.queries ?? []).some(
		(envelope) =>
			envelope.type ===
			Querybuildertypesv5QueryEnvelopeClickHouseSQLDTOType.clickhouse_sql,
	);
	const knownKeys = new Set(
		getTableColumnKeys(spec.queries ?? [], { includeDisabled: true }),
	);
	const secondary = axes.secondary
		.map((axis) => ({
			...axis,
			series: axis.series.filter(
				(key) => hasClickHouseQuery || knownKeys.has(key),
			),
		}))
		.filter((axis) => axis.series.length > 0);
	return updateAxesSlice(spec, { ...axes, secondary });
}
