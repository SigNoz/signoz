import { getToolTipValue } from 'components/Graph/yAxisConfig';
import uPlot, { Axis } from 'uplot';

import { uPlotXAxisValuesFormat } from '../../uPlotLib/utils/constants';
import getGridColor from '../../uPlotLib/utils/getGridColor';
import { AXIS_SIDE, X_SCALE_KEY } from '../constants';
import {
	buildYAxisSizeCalculator,
	isAxisUnfocused,
	isFirstDrawnValueAxis,
} from '../utils/axis';
import { AxisProps, ConfigBuilder, TitledAxis } from './types';

/** Thickness of a title's band, its gap included. */
const AXIS_TITLE_SIZE = 19;
const AXIS_TITLE_GAP = 6;
const AXIS_TITLE_FONT =
	'11px system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/** The default strokes at the alpha uPlot gives a series that lost focus. */
const DIMMED_STROKE = {
	dark: 'rgba(255, 255, 255, 0.3)',
	light: 'rgba(0, 0, 0, 0.3)',
};

/**
 * Builder for uPlot axis configuration
 * Handles creation and merging of axis settings
 * Based on getAxes utility function patterns
 */
export class UPlotAxisBuilder extends ConfigBuilder<AxisProps, Axis> {
	/**
	 * Build grid configuration based on theme and scale type.
	 * Supports partial grid config: provided values override defaults.
	 */
	private buildGridConfig(): uPlot.Axis.Grid | undefined {
		const { grid, isDarkMode, isLogScale } = this.props;

		const defaultStroke = getGridColor(isDarkMode ?? false);
		const defaultWidth = isLogScale ? 0.1 : 0.2;
		const defaultShow = true;

		// Merge partial or full grid config with defaults
		if (grid) {
			return {
				stroke: grid.stroke ?? defaultStroke,
				width: grid.width ?? defaultWidth,
				show: grid.show ?? defaultShow,
			};
		}

		return {
			stroke: defaultStroke,
			width: defaultWidth,
			show: defaultShow,
		};
	}

	/** Styled like the grid, and off when the grid is. */
	private buildBorderConfig(
		grid: uPlot.Axis.Grid | undefined,
	): uPlot.Axis.Border | undefined {
		if (this.props.showBorder === false || !grid || grid.show === false) {
			return undefined;
		}
		return { show: true, stroke: grid.stroke, width: grid.width };
	}

	/**
	 * Build ticks configuration
	 */
	private buildTicksConfig(): uPlot.Axis.Ticks | undefined {
		const { ticks } = this.props;

		// If explicit ticks config provided, use it
		if (ticks) {
			return ticks;
		}

		// Build default ticks config
		return {
			width: 0.3,
			show: true,
		};
	}

	/**
	 * Build values formatter for X-axis (time)
	 * A non-time x axis with a unit or precision formats like a value axis.
	 */
	private buildXAxisValuesFormatter(): uPlot.Axis.Values | undefined {
		const { isTimeAxis, yAxisUnit, decimalPrecision } = this.props;

		if (isTimeAxis) {
			return uPlotXAxisValuesFormat as uPlot.Axis.Values;
		}

		if (yAxisUnit !== undefined || decimalPrecision !== undefined) {
			return this.buildValueAxisFormatter();
		}

		return undefined;
	}

	/**
	 * Build values formatter for Y-axis (values with units)
	 * Blanks splits outside the scale; uPlot's asinh splits always include ±threshold.
	 */
	private buildValueAxisFormatter(): uPlot.Axis.Values {
		const { yAxisUnit, decimalPrecision, scaleKey } = this.props;

		return (u, t): string[] => {
			const scale = u?.scales?.[scaleKey];
			const min = scale?.min ?? -Infinity;
			const max = scale?.max ?? Infinity;
			return t.map((v) => {
				if (
					v === null ||
					v === undefined ||
					Number.isNaN(v) ||
					v < min ||
					v > max
				) {
					return '';
				}
				const value = getToolTipValue(v.toString(), yAxisUnit, decimalPrecision);
				return `${value}`;
			});
		};
	}

	/**
	 * Build values formatter based on axis type and props
	 */
	private buildValuesFormatter(): uPlot.Axis.Values | undefined {
		const { values, scaleKey } = this.props;

		// If explicit values formatter provided, use it
		if (values) {
			return values;
		}

		// Every scale but x is a value scale.
		return scaleKey === X_SCALE_KEY
			? this.buildXAxisValuesFormatter()
			: this.buildValueAxisFormatter();
	}

	/**
	 * Build dynamic size calculator for Y-axis
	 */
	private buildSizeCalculator(): uPlot.Axis.Size | undefined {
		const { size, scaleKey } = this.props;

		// If explicit size calculator provided, use it
		if (size) {
			return size;
		}

		// Value axes size to their widest label.
		if (scaleKey !== X_SCALE_KEY) {
			// uPlot puts the title band outside the axis size, so a titled axis keeps its margin past the title.
			const margin = this.props.title ? 0 : this.props.outerMargin;
			return buildYAxisSizeCalculator(this.props.gap ?? 5, margin);
		}

		return undefined;
	}

	/**
	 * Build stroke color based on props
	 */
	private buildStrokeColor(): Axis.Stroke | undefined {
		const { stroke, isDarkMode, shouldDimOnFocus, scaleKey } = this.props;

		if (stroke !== undefined) {
			return stroke;
		}

		if (isDarkMode !== undefined) {
			const color = isDarkMode ? 'white' : 'black';
			if (!shouldDimOnFocus) {
				return color;
			}
			// uPlot repaints when the focused series changes and asks for the stroke again.
			const dimmed = isDarkMode ? DIMMED_STROKE.dark : DIMMED_STROKE.light;
			return (u): string => (isAxisUnfocused(u, scaleKey) ? dimmed : color);
		}

		return undefined;
	}

	getConfig(): Axis {
		const {
			scaleKey,
			title,
			show = true,
			side = AXIS_SIDE.Bottom,
			space,
			splits,
			filter,
			gap = 5, // default gap is 5
			shouldShareGrid,
		} = this.props;

		const grid = this.buildGridConfig();
		const border = this.buildBorderConfig(grid);
		const ticks = this.buildTicksConfig();
		const values = this.buildValuesFormatter();
		const size = this.buildSizeCalculator();
		const stroke = this.buildStrokeColor();

		const axisConfig: TitledAxis = {
			scale: scaleKey,
			show,
			side,
		};

		// Add properties conditionally
		if (title) {
			// An empty label makes uPlot reserve the band and leave the text to axisTitlesDrawHook.
			axisConfig.label = '';
			axisConfig.title = title;
			axisConfig.labelGap = AXIS_TITLE_GAP;
			axisConfig.labelSize = AXIS_TITLE_SIZE + (this.props.outerMargin ?? 0);
			axisConfig.labelFont = AXIS_TITLE_FONT;
		}
		if (stroke) {
			axisConfig.stroke = stroke;
		}
		if (grid) {
			axisConfig.grid = shouldShareGrid
				? {
						...grid,
						// Asked for on every draw, so the grid moves on when its axis loses its series.
						stroke: (u, axisIdx): string =>
							isFirstDrawnValueAxis(u, axisIdx) ? String(grid.stroke) : 'transparent',
					}
				: grid;
		}
		if (ticks) {
			axisConfig.ticks = ticks;
		}
		if (border) {
			axisConfig.border = border;
		}
		if (values) {
			axisConfig.values = values;
		}
		if (splits) {
			axisConfig.splits = splits;
		}
		if (gap !== undefined) {
			axisConfig.gap = gap;
		}
		if (space !== undefined) {
			axisConfig.space = space;
		}
		if (filter) {
			axisConfig.filter = filter;
		}
		if (size) {
			axisConfig.size = size;
		}

		return axisConfig;
	}

	merge(props: Partial<AxisProps>): void {
		this.props = { ...this.props, ...props };
	}
}

export type { AxisProps };
