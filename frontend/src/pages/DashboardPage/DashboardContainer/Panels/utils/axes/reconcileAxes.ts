import {
	type DashboardtypesPanelSpecDTO,
	Querybuildertypesv5QueryEnvelopeClickHouseSQLDTOType,
} from 'api/generated/services/sigNoz.schemas';
import { convertUnit } from 'constants/formats/dataFormatCategories';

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
 * carrying the unit it was read in. One whose unit doesn't convert to the primary axis's
 * is dropped, since its line would mark an unrelated value. An unset threshold unit is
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
		const isConvertible =
			!unit ||
			!primaryUnit ||
			unit === primaryUnit ||
			convertUnit(threshold.value, unit, primaryUnit) !== null;
		return isConvertible
			? [{ ...threshold, axisId: PRIMARY_AXIS_ID, ...(unit && { unit }) }]
			: [];
	});
}

/**
 * Drops series keys the queries no longer produce from every secondary axis. A disabled
 * query still exists, so its keys stay. Keys are left alone when a ClickHouse SQL query
 * makes them unknowable before a run.
 */
export function pruneSecondaryAxisSeries(
	spec: DashboardtypesPanelSpecDTO,
): DashboardtypesPanelSpecDTO {
	const axes = getPluginSlice<PanelAxesSlice>(spec, 'axes');
	const hasClickHouseQuery = toQueryEnvelopes(spec.queries ?? []).some(
		(envelope) =>
			envelope.type ===
			Querybuildertypesv5QueryEnvelopeClickHouseSQLDTOType.clickhouse_sql,
	);
	if (!axes?.secondary?.length || hasClickHouseQuery) {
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
