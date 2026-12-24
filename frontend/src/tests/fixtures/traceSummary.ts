import type {
	GetTraceSummary200,
	SpantypesGettableTraceSummaryDTO,
} from 'api/generated/services/sigNoz.schemas';

/** A trace summary response with every required field; tests override what they read. */
export const traceSummary = (
	overrides: Partial<SpantypesGettableTraceSummaryDTO> = {},
): GetTraceSummary200 => ({
	status: 'success',
	data: {
		hasMissingSpans: false,
		rootServiceName: 'frontend',
		rootServiceEntryPoint: 'GET /',
		rootSpanStatusCode: 'Unset',
		startTimestampMillis: 0,
		endTimestampMillis: 0,
		totalSpansCount: 1,
		totalErrorSpansCount: 0,
		...overrides,
	},
});
