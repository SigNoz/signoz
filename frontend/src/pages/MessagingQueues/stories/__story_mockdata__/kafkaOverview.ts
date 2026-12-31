/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	type QueryRangeV5200,
	type Querybuildertypesv5QueryRangeRequestDTO,
} from 'api/generated/services/sigNoz.schemas';

import { queryRangeV5ScalarResultsResponse } from '@/storybook/msw/__story_mockdata__/queryRange';

export const CONFIGURATION_STATES = ['complete', 'partial', 'missing'] as const;

export type ConfigurationState = (typeof CONFIGURATION_STATES)[number];

const SPANS_IN_RANGE = 1200;

/**
 * How many spans or metric points one check counts. A check passes on any
 * count above zero, so `partial` zeroes every third and `missing` all of them
 * while spans still arrive, which keeps the checklist rather than the no-data row.
 */
const checkCount = (state: ConfigurationState, index: number): number => {
	if (state === 'complete') {
		return SPANS_IN_RANGE;
	}
	if (state === 'missing') {
		return 0;
	}
	return index % 3 === 0 ? 0 : SPANS_IN_RANGE;
};

/**
 * Each health check group is one request: the span groups count every span and
 * then one count per check, the kafka group counts each metric in its own
 * query. The first aggregation of a span query is the total, never a check.
 */
export const onboardingStatusResponse = (
	body: Querybuildertypesv5QueryRangeRequestDTO,
	state: ConfigurationState,
): QueryRangeV5200 => {
	let checkIndex = 0;

	return queryRangeV5ScalarResultsResponse(
		(body.compositeQuery?.queries ?? []).flatMap((envelope) => {
			if (
				envelope.type !==
				Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query
			) {
				return [];
			}
			const { spec } = envelope;
			const aggregations = spec?.aggregations?.length ?? 0;
			const isTotal = (index: number): boolean =>
				spec?.signal === 'traces' && !spec.filter && index === 0;
			const row = Array.from({ length: aggregations }, (_unused, index) => {
				if (isTotal(index)) {
					return SPANS_IN_RANGE;
				}
				const count = checkCount(state, checkIndex);
				checkIndex += 1;
				return count;
			});

			return [{ queryName: spec?.name ?? '', aggregations, rows: [row] }];
		}),
	);
};
