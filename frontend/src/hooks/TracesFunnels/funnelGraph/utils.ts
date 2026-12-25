import { FunnelStepGraphMetrics } from 'api/traceFunnels';

import { MAX_Y_INTERVALS } from './constants';
import { SegmentRect, StepGraphData } from './types';

export function getStepGraphData(
	data: FunnelStepGraphMetrics | undefined,
): StepGraphData {
	const successSteps: number[] = [];
	const errorSteps: number[] = [];
	let stepCount = 1;

	if (!data) {
		return { successSteps, errorSteps, totalSteps: 0 };
	}

	while (
		data[`total_s${stepCount}_spans`] !== undefined &&
		data[`total_s${stepCount}_errored_spans`] !== undefined
	) {
		const totalSpans = data[`total_s${stepCount}_spans`];
		const erroredSpans = data[`total_s${stepCount}_errored_spans`];
		const successSpans = totalSpans - erroredSpans;

		successSteps.push(successSpans);
		errorSteps.push(erroredSpans);
		stepCount += 1;
	}

	return {
		successSteps,
		errorSteps,
		totalSteps: stepCount - 1,
	};
}

/** Ticks from zero in steps of 1, 2 or 5 times a power of ten. */
export function getYAxisSplits(maxValue: number): number[] {
	const max = maxValue > 0 ? maxValue : 1;
	const rawStep = max / MAX_Y_INTERVALS;
	const magnitude = 10 ** Math.floor(Math.log10(rawStep));
	const factor =
		[1, 2, 5].find((candidate) => rawStep / magnitude <= candidate) ?? 10;
	const step = factor * magnitude;

	return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** A bar segment between two canvas y positions, shrunk by `inset` at both ends. */
export function getSegmentRect({
	center,
	width,
	base,
	top,
	inset,
}: {
	center: number;
	width: number;
	base: number;
	top: number;
	inset: number;
}): SegmentRect {
	const height = base - top;
	const cut = Math.min(inset, height / 2);

	return {
		left: center - width / 2,
		top: top + cut,
		width,
		height: height - 2 * cut,
	};
}
