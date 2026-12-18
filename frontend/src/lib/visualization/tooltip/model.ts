import type { TooltipModel } from './types';

export const rowCount = (model: TooltipModel): number =>
	model.sections.reduce((count, section) => count + section.rows.length, 0);
