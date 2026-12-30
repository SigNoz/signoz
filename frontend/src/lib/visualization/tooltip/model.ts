import type { TooltipModel } from './types';

export const rowCount = (model: TooltipModel<unknown>): number =>
	model.sections.reduce((count, section) => count + section.rows.length, 0);
