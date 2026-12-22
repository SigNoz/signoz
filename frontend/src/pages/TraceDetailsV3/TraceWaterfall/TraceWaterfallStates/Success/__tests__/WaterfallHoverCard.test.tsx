import { render, screen, userEvent, waitFor } from 'tests/test-utils';
import { SpanV3 } from 'types/api/trace/getTraceV3';

import Success from '../Success';

jest.mock('../Filters/Filters', () => {
	function Filters(): null {
		return null;
	}
	return Filters;
});

jest.mock('components/TimelineV3/TimelineV3', () => {
	function TimelineV3(): null {
		return null;
	}
	return { __esModule: true, default: TimelineV3 };
});

// jsdom has no layout, so the virtualizer would render no rows.
jest.mock('@tanstack/react-virtual', () => ({
	useVirtualizer: ({
		count,
	}: {
		count: number;
	}): {
		getVirtualItems: () => Array<{
			index: number;
			key: number;
			start: number;
			size: number;
		}>;
		getTotalSize: () => number;
		scrollToIndex: () => void;
	} => ({
		getVirtualItems: () =>
			Array.from({ length: count }, (_, i) => ({
				index: i,
				key: i,
				start: i * 54,
				size: 54,
			})),
		getTotalSize: () => count * 54,
		scrollToIndex: (): void => {},
	}),
}));

const TRACE_START = 1679748225000000;

const span = (spanId: string, level: number, hasChildren: boolean): SpanV3 => ({
	span_id: spanId,
	trace_id: 'trace-1',
	parent_span_id: level === 0 ? '' : 'root',
	name: spanId,
	'service.name': 'frontend',
	timestamp: TRACE_START,
	duration_nano: 50000000,
	level,
	has_error: false,
	kind: 1,
	kind_string: 'server',
	attributes: {},
	resource: {},
	events: [],
	status_message: '',
	status_code: 0,
	status_code_string: 'OK',
	has_children: hasChildren,
	has_sibling: false,
	sub_tree_node_count: hasChildren ? 2 : 1,
	http_method: '',
	http_url: '',
	http_host: '',
	db_name: '',
	db_operation: '',
	external_http_method: '',
	external_http_url: '',
	response_status_code: '',
	is_remote: '',
	flags: 0,
	trace_state: '',
});

const renderWaterfall = (spans: SpanV3[]): JSX.Element => (
	<Success
		spans={spans}
		traceMetadata={{
			traceId: 'trace-1',
			startTime: TRACE_START,
			endTime: TRACE_START + 1000000,
			hasMissingSpans: false,
		}}
		interestedSpanId={{ spanId: '', isUncollapsed: false }}
		uncollapsedNodes={['root']}
		isFullDataLoaded={false}
		localUncollapsedNodes={new Set()}
		setLocalUncollapsedNodes={(): void => {}}
		setInterestedSpanId={(): void => {}}
		selectedSpan={undefined}
		setSelectedSpan={(): void => {}}
		filteredSpanIds={[]}
		isFilterActive={false}
	/>
);

describe('Waterfall hover card', () => {
	afterEach(() => {
		jest.useRealTimers();
	});

	it('closes when new spans replace the rows', async () => {
		jest.useFakeTimers();
		const user = userEvent.setup({
			advanceTimers: (ms) => jest.advanceTimersByTime(ms),
		});
		const { rerender } = render(
			renderWaterfall([span('root', 0, true), span('child', 1, false)]),
			undefined,
			{ initialRoute: '/trace' },
		);

		await user.hover(screen.getByTestId('span-overview-root'));
		jest.advanceTimersByTime(500);
		await expect(
			screen.findByTestId('span-hover-card-status'),
		).resolves.toBeInTheDocument();

		rerender(renderWaterfall([span('root', 0, true), span('other', 1, false)]));

		await waitFor(() =>
			expect(
				screen.queryByTestId('span-hover-card-status'),
			).not.toBeInTheDocument(),
		);
	});
});
