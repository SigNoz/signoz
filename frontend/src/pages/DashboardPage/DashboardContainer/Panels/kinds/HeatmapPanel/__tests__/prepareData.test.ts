import type { Querybuildertypesv5QueryRangeRequestDTO } from 'api/generated/services/sigNoz.schemas';
import {
	Querybuildertypesv5BucketOptionsLinearDTOKind,
	Querybuildertypesv5BucketOptionsLogDTOKind,
} from 'api/generated/services/sigNoz.schemas';

import { resolveBucketLabel, resolveRequestedBucketKind } from '../prepareData';

const request = (queries: unknown[]): Querybuildertypesv5QueryRangeRequestDTO =>
	({
		compositeQuery: { queries },
	}) as Querybuildertypesv5QueryRangeRequestDTO;

describe('resolveRequestedBucketKind', () => {
	it('reads the kind off the query that carries a bucket axis', () => {
		expect(
			resolveRequestedBucketKind(
				request([
					{ spec: { name: 'A' } },
					{
						spec: {
							name: 'B',
							bucketOptions: {
								kind: Querybuildertypesv5BucketOptionsLinearDTOKind.linear,
								spec: { maxValue: 100 },
							},
						},
					},
				]),
			),
		).toBe(Querybuildertypesv5BucketOptionsLinearDTOKind.linear);
	});

	it('reads a log axis too', () => {
		expect(
			resolveRequestedBucketKind(
				request([
					{
						spec: {
							bucketOptions: {
								kind: Querybuildertypesv5BucketOptionsLogDTOKind.log,
								spec: { scale: 4 },
							},
						},
					},
				]),
			),
		).toBe(Querybuildertypesv5BucketOptionsLogDTOKind.log);
	});

	it('leaves the choice to the server when no query asked for an axis', () => {
		expect(resolveRequestedBucketKind(request([{ spec: {} }]))).toBeUndefined();
		expect(resolveRequestedBucketKind(undefined)).toBeUndefined();
	});
});

describe('resolveBucketLabel', () => {
	it.each([
		[
			'a metric',
			[
				{
					spec: {
						signal: 'metrics',
						aggregations: [{ metricName: 'http_latency' }],
					},
				},
			],
			'Metrics · http_latency',
		],
		[
			'a traces field',
			[
				{
					spec: {
						signal: 'traces',
						aggregations: [{ expression: 'duration_nano' }],
					},
				},
			],
			'Traces · duration_nano',
		],
		[
			'the enabled query, past a disabled one',
			[
				{
					spec: {
						signal: 'logs',
						disabled: true,
						aggregations: [{ expression: 'code.lineno' }],
					},
				},
				{ spec: { signal: 'logs', aggregations: [{ expression: 'quantity' }] } },
			],
			'Logs · quantity',
		],
		['nothing for ClickHouse', [{ spec: { query: 'SELECT 1' } }], undefined],
	])('names %s', (_label, queries, expected) => {
		expect(resolveBucketLabel(request(queries))).toBe(expected);
	});
});
