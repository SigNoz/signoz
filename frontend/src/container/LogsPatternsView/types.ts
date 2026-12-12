export interface PatternRow {
	id: string;
	pattern: string;
	count: number;
	percent: number;
	trend: [number[], number[]];
}

export interface PatternsTimeRange {
	startMs: number;
	endMs: number;
	stepSeconds: number;
}
