import { SpanV3 } from 'types/api/trace/getTraceV3';

import { getSpanDisplayData } from '../utils';

const createSpan = (overrides: Record<string, unknown> = {}): SpanV3 =>
	({
		span_id: 's1',
		trace_id: 't1',
		name: 'GET /api',
		attributes: { 'http.method': 'GET' },
		resource: { 'service.name': 'api' },
		level: 1,
		has_children: true,
		sub_tree_node_count: 3,
		'service.name': 'api',
		time_unix: 1700000000,
		formattedInput: '[]',
		...overrides,
	}) as unknown as SpanV3;

describe('getSpanDisplayData', () => {
	it('keeps only allow-listed fields, including scope', () => {
		const scope = {
			name: 'io.opentelemetry.instrumentation',
			version: '1.0.0',
			attributes: { 'lib.lang': 'js' },
		};

		expect(getSpanDisplayData(createSpan({ scope }))).toStrictEqual({
			span_id: 's1',
			trace_id: 't1',
			name: 'GET /api',
			attributes: { 'http.method': 'GET' },
			resource: { 'service.name': 'api' },
			scope,
		});
	});

	it('omits scope when the span has none', () => {
		expect(getSpanDisplayData(createSpan())).not.toHaveProperty('scope');
	});
});
