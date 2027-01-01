import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import { pluralize } from 'utils/pluralize';

import type { AnyThreshold, PanelAxesSlice } from '../../Panels/types/sections';
import { getPluginSlice } from '../../Panels/utils/pluginSlice';
import { secondaryAxisName } from '../ConfigPane/sections/AxesSection/secondaryAxes';

/** What saving took off the panel along with its empty axes; undefined when none went. */
export function describeRemovedAxes(
	draft: DashboardtypesPanelSpecDTO,
	saved: DashboardtypesPanelSpecDTO,
): string | undefined {
	const secondaryOf = (
		spec: DashboardtypesPanelSpecDTO,
	): NonNullable<PanelAxesSlice['secondary']> =>
		getPluginSlice<PanelAxesSlice>(spec, 'axes')?.secondary ?? [];
	const thresholdsOf = (spec: DashboardtypesPanelSpecDTO): AnyThreshold[] =>
		getPluginSlice<AnyThreshold[]>(spec, 'thresholds') ?? [];

	const savedIds = new Set(secondaryOf(saved).map((axis) => axis.id));
	const removed = secondaryOf(draft)
		.map((axis, index) => ({
			id: axis.id,
			title: secondaryAxisName(axis, index),
		}))
		.filter((axis) => !savedIds.has(axis.id));
	if (!removed.length) {
		return undefined;
	}

	const removedIds = new Set(removed.map((axis) => axis.id));
	const affectedCount = thresholdsOf(draft).filter(
		(threshold) =>
			'axisId' in threshold &&
			!!threshold.axisId &&
			removedIds.has(threshold.axisId),
	).length;
	const droppedCount = thresholdsOf(draft).length - thresholdsOf(saved).length;
	const movedCount = affectedCount - droppedCount;

	const titles = removed.map((axis) => `"${axis.title}"`).join(', ');
	return [
		removed.length === 1
			? `Removed axis ${titles} because it has no series.`
			: `Removed axes ${titles} because they have no series.`,
		movedCount > 0 &&
			`${pluralize(movedCount, 'threshold')} moved to the primary axis.`,
		droppedCount > 0 &&
			`${pluralize(droppedCount, 'threshold')} removed because the unit doesn't match the primary axis.`,
	]
		.filter(Boolean)
		.join(' ');
}
