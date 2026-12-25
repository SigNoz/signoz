export interface HoveredBar {
	index: number;
	type: 'total' | 'error';
}

export interface StepGraphData {
	successSteps: number[];
	errorSteps: number[];
	totalSteps: number;
}

export interface SegmentRect {
	left: number;
	top: number;
	width: number;
	height: number;
}
