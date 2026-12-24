import type { SpantypesWaterfallSpanDTO } from 'api/generated/services/sigNoz.schemas';

/** A waterfall span with every required field; tests override what they read. */
export const waterfallSpan = (
	overrides: Pick<SpantypesWaterfallSpanDTO, 'span_id' | 'trace_id'> &
		Partial<SpantypesWaterfallSpanDTO>,
): SpantypesWaterfallSpanDTO => ({
	parent_span_id: '',
	level: 0,
	has_children: false,
	name: overrides.span_id,
	time_unix: 1_700_000_000_000,
	duration_nano: 1_000_000,
	references: [],
	attributes: {},
	resource: {},
	events: [],
	flags: 0,
	has_error: false,
	is_remote: '',
	kind_string: '',
	response_status_code: '',
	status_code_string: '',
	status_message: '',
	sub_tree_node_count: 0,
	...overrides,
});
