import type { TooltipModel, TooltipRow } from './types';

export const rowCount = (model: TooltipModel<unknown>): number =>
	model.sections.reduce((count, section) => count + section.rows.length, 0);

/** The rows as the tooltip shows them: the active one first, then the sections. */
export const rowOrder = (model: TooltipModel): string[] => [
	...(model.active ? [model.active.id] : []),
	...model.sections
		.flatMap((section) => section.rows.map((row) => row.id))
		.filter((id) => id !== model.active?.id),
];

/**
 * A pinned list keeps the order it was pinned with: the active row is marked where
 * it sits instead of floating above the divider, so picking another leaves every
 * row in place.
 */
export function holdRowOrder(
	model: TooltipModel,
	order: readonly string[],
): TooltipModel {
	const rank = new Map(order.map((id, index) => [id, index]));
	const byRank = (a: TooltipRow, b: TooltipRow): number =>
		(rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity);
	return {
		...model,
		active: null,
		sections: model.sections.map((section) => ({
			...section,
			rows: [...section.rows]
				.sort(byRank)
				.map((row) => ({ ...row, active: row.id === model.active?.id })),
		})),
	};
}
