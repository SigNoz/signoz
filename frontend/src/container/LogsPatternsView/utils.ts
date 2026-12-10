import {
	Querybuildertypesv5PatternDTO,
	Querybuildertypesv5PatternsDataDTO,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5LogAggregationDTOSignal as LogSignal,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	Querybuildertypesv5QueryRangeRequestDTO,
	Querybuildertypesv5RequestTypeDTO,
	QueryRangeV5200,
} from 'api/generated/services/sigNoz.schemas';
import { formatStringLiteralForExpression } from 'components/QueryBuilderV2/utils';
import { NANO_SECOND_MULTIPLIER } from 'store/globalTime';

import { PatternRow, PatternsTimeRange } from './types';

export const PATTERNS_LIMIT = 100;

// The backend caps a pattern's trend at 60 steps.
const MAX_TREND_STEPS = 60;

export function getPatternsTimeRange(
	minTimeNs: number,
	maxTimeNs: number,
): PatternsTimeRange {
	const startMs = Math.floor(minTimeNs / NANO_SECOND_MULTIPLIER);
	const endMs = Math.floor(maxTimeNs / NANO_SECOND_MULTIPLIER);
	const stepSeconds = Math.max(
		1,
		Math.ceil((endMs - startMs) / 1000 / MAX_TREND_STEPS),
	);
	return { startMs, endMs, stepSeconds };
}

export function buildPatternsRequest(
	queryName: string,
	filterExpression: string,
	{ startMs, endMs, stepSeconds }: PatternsTimeRange,
): Querybuildertypesv5QueryRangeRequestDTO {
	return {
		schemaVersion: 'v1',
		start: startMs,
		end: endMs,
		requestType: Querybuildertypesv5RequestTypeDTO.pattern,
		compositeQuery: {
			queries: [
				{
					type: Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query,
					spec: {
						name: queryName,
						signal: LogSignal.logs,
						limit: PATTERNS_LIMIT,
						stepInterval: stepSeconds,
						filter: { expression: filterExpression },
					},
				},
			],
		},
	};
}

export function getPatternsData(
	response: QueryRangeV5200 | undefined,
): Querybuildertypesv5PatternsDataDTO | null {
	const result = response?.data?.data?.results?.[0];
	if (!result || typeof result !== 'object' || !('sampleRate' in result)) {
		return null;
	}
	return result as Querybuildertypesv5PatternsDataDTO;
}

// The backend leaves out steps without logs; fill them with zero on the request's step grid.
export function getTrendSeries(
	trend: Querybuildertypesv5PatternDTO['trend'],
	{ startMs, endMs, stepSeconds }: PatternsTimeRange,
): [number[], number[]] {
	const stepMs = stepSeconds * 1000;
	const steps = Math.max(1, Math.ceil((endMs - startMs) / stepMs));
	const xs = Array.from({ length: steps }, (_, i) => startMs + i * stepMs);
	const ys = new Array<number>(steps).fill(0);
	(trend ?? []).forEach(({ timestamp, count }) => {
		const index = Math.round((timestamp - startMs) / stepMs);
		if (index >= 0 && index < steps) {
			ys[index] += count;
		}
	});
	return [xs, ys];
}

export function toPatternRows(
	data: Querybuildertypesv5PatternsDataDTO | null,
	timeRange: PatternsTimeRange,
): PatternRow[] {
	return (data?.patterns ?? []).map((item) => ({
		id: item.id,
		pattern: item.pattern,
		count: item.count,
		percent: item.percent,
		trend: getTrendSeries(item.trend, timeRange),
	}));
}

export function getPatternRowKey(row: PatternRow): string {
	return row.id;
}

export function formatPatternCount(count: number): string {
	return count.toLocaleString('en-US');
}

export function formatPatternShare(percent: number): string {
	if (percent > 0 && percent < 0.1) {
		return '<0.1%';
	}
	return `${percent.toFixed(1)}%`;
}

export type PatternFilterMode = 'pattern' | 'body';

// A <*> is one token but % can span several, so LIKE can match more logs than the pattern counts.
export function patternToBodyLike(template: string): string {
	return template
		.split('<*>')
		.map((part) => part.replace(/[\\%_]/g, '\\$&'))
		.join('%');
}

function getPatternFilter(template: string, mode: PatternFilterMode): string {
	if (mode === 'body') {
		return `body LIKE ${formatStringLiteralForExpression(patternToBodyLike(template))}`;
	}
	return `pattern(${formatStringLiteralForExpression(template)})`;
}

// Parenthesised when it has an OR, which binds looser than the added AND.
export function addPatternToExpression(
	expression: string,
	template: string,
	mode: PatternFilterMode = 'pattern',
): string {
	const patternFilter = getPatternFilter(template, mode);
	const base = expression.trim();
	if (!base) {
		return patternFilter;
	}
	const scoped = /\bor\b/i.test(base) ? `(${base})` : base;
	return `${scoped} AND ${patternFilter}`;
}
