import type { DashboardtypesSecondaryAxisDTO } from 'api/generated/services/sigNoz.schemas';
import type { PanelAxesSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { v4 as uuid } from 'uuid';

/** Ids only need to be unique within the panel; thresholds refer to them. */
export const newAxisId = (): string => uuid().slice(0, 8);

/** The value columns no secondary axis takes, which the primary axis draws. */
export function listPrimarySeries(
	valueColumnKeys: string[],
	axes: Pick<DashboardtypesSecondaryAxisDTO, 'series'>[],
): string[] {
	const bound = new Set(axes.flatMap((axis) => axis.series));
	return valueColumnKeys.filter((key) => !bound.has(key));
}

/** Whether two axes share a unit while either has no label to tell them apart. */
export function hasUnlabelledSameUnit(
	axes: Pick<DashboardtypesSecondaryAxisDTO, 'unit' | 'label'>[],
): boolean {
	const byUnit = new Map<
		string,
		Pick<DashboardtypesSecondaryAxisDTO, 'label'>[]
	>();
	axes.forEach((axis) => {
		if (axis.unit) {
			byUnit.set(axis.unit, [...(byUnit.get(axis.unit) ?? []), axis]);
		}
	});
	return [...byUnit.values()].some(
		(sameUnit) => sameUnit.length > 1 && sameUnit.some((axis) => !axis.label),
	);
}

export const secondaryAxisName = (
	axis: Pick<DashboardtypesSecondaryAxisDTO, 'label'>,
	index: number,
): string => axis.label || `Secondary axis ${index + 1}`;

export const primaryAxisName = (
	axes: Pick<PanelAxesSlice, 'label'> | undefined,
): string => axes?.label || 'Primary axis';

/** An axis's name followed by its unit, as the cards and the threshold picker show it. */
export const axisTitle = (name: string, unit: string | undefined): string =>
	unit ? `${name} · ${unit}` : name;

export const describeSeries = (series: string[]): string =>
	series.length > 0 ? series.join(', ') : 'no series';
