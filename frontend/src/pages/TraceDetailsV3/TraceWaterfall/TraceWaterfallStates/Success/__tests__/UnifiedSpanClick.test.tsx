import React from 'react';
import { getCurrentLocation } from 'lib/router/navigation';
import { TraceDetailsTab } from 'pages/TraceDetailsV3/constants';
import { useTraceDetailsTab } from 'pages/TraceDetailsV3/hooks/useTraceDetailsTab';
import { render, screen, userEvent, waitFor } from 'tests/test-utils';
import { SpanV3 } from 'types/api/trace/getTraceV3';

// Local identity-proxy mock for this module so `styles.foo` resolves to
// `'foo'` in test assertions. The global `__mocks__/cssMock.ts` stays as
// `export default {}`; we override resolution for this specific file only.
jest.mock(
	'../Success.module.scss',
	() =>
		new Proxy(
			{},
			{
				get: (_target, prop): string | undefined =>
					typeof prop === 'string' && prop !== '__esModule' ? prop : undefined,
			},
		),
);

import Success from '../Success';
import successStyles from '../Success.module.scss';

const renderWithTraceProvider: typeof render = (ui, options, customOptions) =>
	render(ui, options, customOptions);

const getSearchParam = (key: string): string | null =>
	new URLSearchParams(getCurrentLocation().search).get(key);

// App provider is already handled by test-utils

// Mock the Filters component that's causing React Query issues
jest.mock('../Filters/Filters', () => {
	function Filters(): null {
		return null;
	}
	Filters.displayName = 'Filters';
	return Filters;
});

// Mock other potential dependencies
jest.mock(
	'pages/TraceDetailsV3/TraceWaterfall/AddSpanToFunnelModal/AddSpanToFunnelModal',
	() => {
		function AddSpanToFunnelModal(): null {
			return null;
		}
		AddSpanToFunnelModal.displayName = 'AddSpanToFunnelModal';
		return AddSpanToFunnelModal;
	},
);

jest.mock('pages/TraceDetailsV3/TraceWaterfall/SpanLineActionButtons', () => {
	function SpanLineActionButtons(): null {
		return null;
	}
	SpanLineActionButtons.displayName = 'SpanLineActionButtons';
	return SpanLineActionButtons;
});

jest.mock('components/HttpStatusBadge/HttpStatusBadge', () => {
	function HttpStatusBadge(): null {
		return null;
	}
	HttpStatusBadge.displayName = 'HttpStatusBadge';
	return HttpStatusBadge;
});

jest.mock('components/TimelineV3/TimelineV3', () => {
	function TimelineV3(): null {
		return null;
	}
	TimelineV3.displayName = 'TimelineV3';
	return { __esModule: true, default: TimelineV3 };
});

// Mock other utilities that might cause issues
jest.mock('lib/uPlotLib/utils/generateColor', () => ({
	generateColor: (): string => '#1890ff',
	colorToRgb: (): string => '24, 144, 255',
	hashFn: (): number => 0,
}));

jest.mock('utils/traceUtils', () => ({
	convertTimeToRelevantUnit: (
		value: number,
	): { time: number; timeUnitName: string } => ({
		time: value < 1000 ? value : value / 1000,
		timeUnitName: value < 1000 ? 'ms' : 's',
	}),
}));

jest.mock('utils/toFixed', () => ({
	toFixed: (value: number, decimals: number): string => value.toFixed(decimals),
}));

// Mock useVirtualizer to render all items without actual virtualization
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
		scrollToIndex: jest.Mock;
	} => ({
		getVirtualItems: (): Array<{
			index: number;
			key: number;
			start: number;
			size: number;
		}> =>
			Array.from({ length: count }, (_, i) => ({
				index: i,
				key: i,
				start: i * 54,
				size: 54,
			})),
		getTotalSize: (): number => count * 54,
		scrollToIndex: jest.fn(),
	}),
	Virtualizer: jest.fn(),
}));

const mockTraceMetadata = {
	traceId: 'test-trace-id',
	startTime: 1679748225000000,
	endTime: 1679748226000000,
	hasMissingSpans: false,
};

const createMockSpan = (spanId: string, level = 1): SpanV3 => ({
	span_id: spanId,
	trace_id: 'test-trace-id',
	parent_span_id: level === 0 ? '' : 'span-1',
	name: `Test Span ${spanId}`,
	'service.name': 'test-service',
	timestamp: mockTraceMetadata.startTime + level * 100000,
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
	has_children: false,
	has_sibling: false,
	sub_tree_node_count: 1,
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

const mockSpans = [
	createMockSpan('span-1', 0),
	createMockSpan('span-2', 1),
	createMockSpan('span-3', 1),
];

// Shared TestComponent for all tests. Default selectedSpan to the root mirrors
// what TraceDetailsV3's deep-link one-shot effect does when there's no spanId
// in the URL — Success no longer owns that default itself.
function TestComponent(): JSX.Element {
	const [selectedSpan, setSelectedSpan] = React.useState<SpanV3 | undefined>(
		mockSpans[0],
	);

	return (
		<Success
			spans={mockSpans}
			traceMetadata={mockTraceMetadata}
			interestedSpanId={{ spanId: '', isUncollapsed: false }}
			uncollapsedNodes={mockSpans.map((s) => s.span_id)}
			isFullDataLoaded={false}
			localUncollapsedNodes={new Set()}
			setLocalUncollapsedNodes={jest.fn()}
			setInterestedSpanId={jest.fn()}
			selectedSpan={selectedSpan}
			setSelectedSpan={setSelectedSpan}
			filteredSpanIds={[]}
			isFilterActive={false}
		/>
	);
}

describe('Span Click User Flows', () => {
	const FIRST_SPAN_TEST_ID = 'span-overview-span-1';
	const FIRST_SPAN_DURATION_TEST_ID = 'span-duration-span-1';
	const SECOND_SPAN_TEST_ID = 'span-overview-span-2';
	const SECOND_SPAN_DURATION_TEST_ID = 'span-duration-span-2';
	const INTERESTED_SPAN_CLASS = successStyles.isInterested;

	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('clicking span updates URL with spanId parameter', async () => {
		const user = userEvent.setup();

		renderWithTraceProvider(
			<Success
				spans={mockSpans}
				traceMetadata={mockTraceMetadata}
				interestedSpanId={{ spanId: '', isUncollapsed: false }}
				uncollapsedNodes={mockSpans.map((s) => s.span_id)}
				isFullDataLoaded={false}
				localUncollapsedNodes={new Set()}
				setLocalUncollapsedNodes={jest.fn()}
				setInterestedSpanId={jest.fn()}
				selectedSpan={undefined}
				setSelectedSpan={jest.fn()}
				filteredSpanIds={[]}
				isFilterActive={false}
			/>,
			undefined,
			{ initialRoute: '/trace' },
		);

		// Initially URL should not have spanId
		expect(getSearchParam('spanId')).toBeNull();

		// Click on the actual span element (not the wrapper)
		const spanElement = screen.getByTestId(FIRST_SPAN_TEST_ID);
		await user.click(spanElement);

		await waitFor(() => expect(getSearchParam('spanId')).toBe('span-1'));
	});

	it('clicking span duration visually selects the span', async () => {
		const user = userEvent.setup();

		renderWithTraceProvider(<TestComponent />, undefined, {
			initialRoute: '/trace',
		});

		await waitFor(() => {
			const spanDurationElement = screen.getByTestId(FIRST_SPAN_DURATION_TEST_ID);
			expect(spanDurationElement).toHaveClass(INTERESTED_SPAN_CLASS);
		});

		const span2DurationElement = screen.getByTestId(SECOND_SPAN_DURATION_TEST_ID);
		await user.click(span2DurationElement);

		await waitFor(() => {
			const spanDurationElement = screen.getByTestId(FIRST_SPAN_DURATION_TEST_ID);
			const span2DurationElement = screen.getByTestId(
				SECOND_SPAN_DURATION_TEST_ID,
			);

			expect(spanDurationElement).not.toHaveClass(INTERESTED_SPAN_CLASS);
			expect(span2DurationElement).toHaveClass(INTERESTED_SPAN_CLASS);
		});
	});

	it('both click areas produce the same visual result', async () => {
		const user = userEvent.setup();

		renderWithTraceProvider(<TestComponent />, undefined, {
			initialRoute: '/trace',
		});

		await waitFor(() => {
			const spanOverviewElement = screen.getByTestId(FIRST_SPAN_TEST_ID);
			const spanDurationElement = screen.getByTestId(FIRST_SPAN_DURATION_TEST_ID);

			expect(spanOverviewElement).toHaveClass(INTERESTED_SPAN_CLASS);
			expect(spanDurationElement).toHaveClass(INTERESTED_SPAN_CLASS);
		});

		const span2Element = screen.getByTestId(SECOND_SPAN_TEST_ID);
		await user.click(span2Element);

		await waitFor(() => {
			const spanOverviewElement = screen.getByTestId(FIRST_SPAN_TEST_ID);
			const spanDurationElement = screen.getByTestId(FIRST_SPAN_DURATION_TEST_ID);

			expect(spanOverviewElement).not.toHaveClass(INTERESTED_SPAN_CLASS);
			expect(spanDurationElement).not.toHaveClass(INTERESTED_SPAN_CLASS);

			const span2OverviewElement = screen.getByTestId(SECOND_SPAN_TEST_ID);
			const span2DurationElement = screen.getByTestId(
				SECOND_SPAN_DURATION_TEST_ID,
			);

			expect(span2OverviewElement).toHaveClass(INTERESTED_SPAN_CLASS);
			expect(span2DurationElement).toHaveClass(INTERESTED_SPAN_CLASS);
		});
	});

	it('clicking different spans updates selection correctly', async () => {
		const user = userEvent.setup();

		renderWithTraceProvider(<TestComponent />, undefined, {
			initialRoute: '/trace',
		});

		await waitFor(() => {
			const span1Element = screen.getByTestId(FIRST_SPAN_TEST_ID);
			expect(span1Element).toHaveClass(INTERESTED_SPAN_CLASS);
		});

		const span2Element = screen.getByTestId(SECOND_SPAN_TEST_ID);
		await user.click(span2Element);

		await waitFor(() => {
			const span1Element = screen.getByTestId(FIRST_SPAN_TEST_ID);
			const span2ElementSub = screen.getByTestId(SECOND_SPAN_TEST_ID);

			expect(span1Element).not.toHaveClass(INTERESTED_SPAN_CLASS);
			expect(span2ElementSub).toHaveClass(INTERESTED_SPAN_CLASS);
		});
	});

	it('preserves existing URL parameters when selecting spans', async () => {
		const user = userEvent.setup();

		renderWithTraceProvider(
			<Success
				spans={mockSpans}
				traceMetadata={mockTraceMetadata}
				interestedSpanId={{ spanId: '', isUncollapsed: false }}
				uncollapsedNodes={mockSpans.map((s) => s.span_id)}
				isFullDataLoaded={false}
				localUncollapsedNodes={new Set()}
				setLocalUncollapsedNodes={jest.fn()}
				setInterestedSpanId={jest.fn()}
				selectedSpan={undefined}
				setSelectedSpan={jest.fn()}
				filteredSpanIds={[]}
				isFilterActive={false}
			/>,
			undefined,
			{
				initialRoute:
					'/trace?existingParam=existingValue&anotherParam=anotherValue',
			},
		);

		const spanElement = screen.getByTestId(FIRST_SPAN_TEST_ID);
		await user.click(spanElement);

		await waitFor(() => expect(getSearchParam('spanId')).toBe('span-1'));
		expect(getSearchParam('existingParam')).toBe('existingValue');
		expect(getSearchParam('anotherParam')).toBe('anotherValue');
	});

	it('keeps a tab param the router has not seen when selecting spans', async () => {
		const user = userEvent.setup();

		// Writes `tab` the way the page does: a shallow nuqs write the router doesn't see.
		function SelectThreadTab(): JSX.Element {
			const [, setTab] = useTraceDetailsTab();
			return (
				<button
					type="button"
					aria-label="Select thread tab"
					data-testid="select-thread-tab"
					onClick={(): void => {
						void setTab(TraceDetailsTab.Thread);
					}}
				/>
			);
		}

		renderWithTraceProvider(
			<>
				<SelectThreadTab />
				<Success
					spans={mockSpans}
					traceMetadata={mockTraceMetadata}
					interestedSpanId={{ spanId: '', isUncollapsed: false }}
					uncollapsedNodes={mockSpans.map((s) => s.span_id)}
					isFullDataLoaded={false}
					localUncollapsedNodes={new Set()}
					setLocalUncollapsedNodes={jest.fn()}
					setInterestedSpanId={jest.fn()}
					selectedSpan={undefined}
					setSelectedSpan={jest.fn()}
					filteredSpanIds={[]}
					isFilterActive={false}
				/>
			</>,
			undefined,
			{ initialRoute: '/trace' },
		);

		await user.click(screen.getByTestId('select-thread-tab'));
		expect(getSearchParam('tab')).toBeNull();

		const spanElement = screen.getByTestId(FIRST_SPAN_TEST_ID);
		await user.click(spanElement);

		await waitFor(() => expect(getSearchParam('spanId')).toBe('span-1'));
		expect(getSearchParam('tab')).toBe(TraceDetailsTab.Thread);
	});
});
