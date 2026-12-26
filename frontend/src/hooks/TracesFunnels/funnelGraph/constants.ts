import { Color } from '@signozhq/design-tokens';

export const BAR_COLORS = {
	total: Color.BG_ROBIN_500,
	error: Color.BG_CHERRY_500,
};
export const HOVERED_BAR_COLORS = {
	total: '#2655ff',
	error: '#ff1018',
};

export const CHART_HEIGHT = 370;
/** Share of a step's slot that its bar fills. */
export const BAR_WIDTH_RATIO = 0.72;
export const BAR_RADIUS_PX = 2;
/** Cut from both ends of the error segment, leaving a gap over the success one. */
export const ERROR_INSET_PX = 2;
export const MAX_Y_INTERVALS = 10;

export const AXIS_FONT = "12px 'Geist Mono', monospace";
export const AXIS_LABEL_COLOR = '#666';
export const GRID_COLOR = 'rgba(192, 193, 195, 0.04)';
export const BORDER_COLOR = 'rgba(0, 0, 0, 0.1)';
