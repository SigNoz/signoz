import { v4 as uuid } from 'uuid';

/** Ids only need to be unique within the panel; thresholds refer to them. */
export const newAxisId = (): string => uuid().slice(0, 8);

/** Whether two axes share a unit while either has no label to tell them apart. */
export function hasUnlabelledSameUnit(
	axes: Array<{ unit?: string; label?: string }>,
): boolean {
	const byUnit = new Map<string, Array<{ label?: string }>>();
	axes.forEach((axis) => {
		if (axis.unit) {
			byUnit.set(axis.unit, [...(byUnit.get(axis.unit) ?? []), axis]);
		}
	});
	return [...byUnit.values()].some(
		(sameUnit) => sameUnit.length > 1 && sameUnit.some((axis) => !axis.label),
	);
}
