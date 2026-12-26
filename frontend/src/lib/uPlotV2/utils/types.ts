import type uPlot from 'uplot';
import { Range } from 'uplot';

export type LogScaleLimits = {
	min: number | null;
	max: number | null;
	softMin: number | null;
	softMax: number | null;
};

/** `Range.Function` with the bounds uPlot really passes: null for a scale without data. */
export type RangeFunction = (
	u: uPlot,
	dataMin: number | null,
	dataMax: number | null,
	scaleKey: string,
) => Range.MinMax;

export type RangeFunctionParams = {
	rangeConfig: Range.Config;
	hardMinOnly: boolean;
	hardMaxOnly: boolean;
	hasFixedRange: boolean;
	/** Default true. False spans the soft limits, there being no data to fit. */
	hasSeries?: boolean;
	min: number | null;
	max: number | null;
};
