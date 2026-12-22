import { getToolTipValue } from 'components/Graph/yAxisConfig';
import uPlot, { Axis } from 'uplot';

import { uPlotXAxisValuesFormat } from '../../uPlotLib/utils/constants';
import getGridColor from '../../uPlotLib/utils/getGridColor';
import { buildYAxisSizeCalculator } from '../utils/axis';
import { AxisProps, ConfigBuilder } from './types';

/**
 * Builder for uPlot axis configuration
 * Handles creation and merging of axis settings
 * Based on getAxes utility function patterns
 */
/** Space between an axis title and its tick values; uPlot's default leaves none. */
const AXIS_LABEL_GAP = 8;
/** uPlot's default thickness of the title band. */
const AXIS_LABEL_SIZE = 30;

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

	/** Styled like the grid. Follows the grid's visibility unless `showBorder` says otherwise. */
	private buildBorderConfig(
		grid: uPlot.Axis.Grid | undefined,
	): uPlot.Axis.Border | undefined {
		const { showBorder } = this.props;
		if (showBorder === false || !grid || (grid.show === false && !showBorder)) {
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
		return scaleKey === 'x'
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
		if (scaleKey !== 'x') {
			// uPlot draws the title outside the axis size, so a titled axis keeps its margin past the title.
			const margin = this.props.label ? 0 : this.props.outerMargin;
			return buildYAxisSizeCalculator(this.props.gap ?? 5, margin);
		}

		return undefined;
	}

	/**
	 * Build stroke color based on props
	 */
	private buildStrokeColor(): string | undefined {
		const { stroke, isDarkMode } = this.props;

		if (stroke !== undefined) {
			return stroke;
		}

		if (isDarkMode !== undefined) {
			return isDarkMode ? 'white' : 'black';
		}

		return undefined;
	}

	getConfig(): Axis {
		const {
			scaleKey,
			label,
			show = true,
			side = 2, // bottom by default
			space,
			splits,
			filter,
			gap = 5, // default gap is 5
		} = this.props;

		const grid = this.buildGridConfig();
		const border = this.buildBorderConfig(grid);
		const ticks = this.buildTicksConfig();
		const values = this.buildValuesFormatter();
		const size = this.buildSizeCalculator();
		const stroke = this.buildStrokeColor();

		const axisConfig: Axis = {
			scale: scaleKey,
			show,
			side,
		};

		// Add properties conditionally
		if (label) {
			axisConfig.label = label;
			axisConfig.labelGap = AXIS_LABEL_GAP;
			axisConfig.labelSize = AXIS_LABEL_SIZE + (this.props.outerMargin ?? 0);
		}
		if (stroke) {
			axisConfig.stroke = stroke;
		}
		if (grid) {
			axisConfig.grid = grid;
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
