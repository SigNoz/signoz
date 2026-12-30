import { render } from '@testing-library/react';
import useGetTraceFlamegraphV3 from 'hooks/trace/useGetTraceFlamegraphV3';
import { AllTheProviders, screen } from 'tests/test-utils';
import { SpanV3 } from 'types/api/trace/getTraceV3';

import { FLAMEGRAPH_SPAN_LIMIT } from '../constants';
import TraceFlamegraph from '../TraceFlamegraph';

jest.mock('hooks/trace/useGetTraceFlamegraphV3');

// Short-circuit the worker so the test doesn't depend on layout computation.
jest.mock('../hooks/useVisualLayoutWorker', () => ({
	useVisualLayoutWorker: (): unknown => ({
		layout: { totalVisualRows: 0, visualRows: [] },
		isComputing: false,
		error: null,
	}),
}));

const mockUseGetTraceFlamegraph =
	useGetTraceFlamegraphV3 as jest.MockedFunction<typeof useGetTraceFlamegraphV3>;

function renderFlamegraph(props: {
	selectedSpan: SpanV3 | undefined;
	totalSpansCount: number;
}): ReturnType<typeof render> {
	return render(
		<AllTheProviders>
			<TraceFlamegraph
				filteredSpanIds={[]}
				isFilterActive={false}
				selectedSpan={props.selectedSpan}
				totalSpansCount={props.totalSpansCount}
			/>
		</AllTheProviders>,
	);
}

function makeSpan(spanId: string): SpanV3 {
	return { span_id: spanId } as SpanV3;
}

describe('TraceFlamegraph - selectedSpanId pass-through', () => {
	beforeEach(() => {
		mockUseGetTraceFlamegraph.mockReset();
		mockUseGetTraceFlamegraph.mockReturnValue({
			data: { spans: [] },
			isFetching: false,
			error: null,
		} as never);
	});

	it('passes selectedSpanId: undefined when below sampling threshold and no selection', () => {
		renderFlamegraph({ selectedSpan: undefined, totalSpansCount: 500 });
		expect(mockUseGetTraceFlamegraph).toHaveBeenLastCalledWith(
			expect.objectContaining({ selectedSpanId: undefined }),
		);
	});

	it('omits selectedSpanId even when a span is selected, if trace is not sampled', () => {
		renderFlamegraph({ selectedSpan: makeSpan('abc'), totalSpansCount: 500 });
		expect(mockUseGetTraceFlamegraph).toHaveBeenLastCalledWith(
			expect.objectContaining({ selectedSpanId: undefined }),
		);
	});

	it('passes selectedSpan.span_id when trace is sampled and a span is selected', () => {
		renderFlamegraph({
			selectedSpan: makeSpan('abc'),
			totalSpansCount: 500_000,
		});
		expect(mockUseGetTraceFlamegraph).toHaveBeenLastCalledWith(
			expect.objectContaining({ selectedSpanId: 'abc' }),
		);
	});

	it('refetches with the new id when a different span is selected in sampled mode', () => {
		const { rerender } = renderFlamegraph({
			selectedSpan: makeSpan('abc'),
			totalSpansCount: 500_000,
		});
		rerender(
			<AllTheProviders>
				<TraceFlamegraph
					filteredSpanIds={[]}
					isFilterActive={false}
					selectedSpan={makeSpan('xyz')}
					totalSpansCount={500_000}
				/>
			</AllTheProviders>,
		);
		expect(mockUseGetTraceFlamegraph).toHaveBeenLastCalledWith(
			expect.objectContaining({ selectedSpanId: 'xyz' }),
		);
		expect(mockUseGetTraceFlamegraph.mock.calls.length).toBeGreaterThanOrEqual(2);
	});

	it('treats totalSpansCount === FLAMEGRAPH_SPAN_LIMIT as non-sampled', () => {
		renderFlamegraph({
			selectedSpan: makeSpan('abc'),
			totalSpansCount: FLAMEGRAPH_SPAN_LIMIT,
		});
		expect(mockUseGetTraceFlamegraph).toHaveBeenLastCalledWith(
			expect.objectContaining({ selectedSpanId: undefined }),
		);
	});
});

describe('TraceFlamegraph - before the first response', () => {
	const unansweredResult = (
		error: Error | null,
	): ReturnType<typeof useGetTraceFlamegraphV3> =>
		({ data: undefined, isFetching: false, error }) as ReturnType<
			typeof useGetTraceFlamegraphV3
		>;

	const renderWithFallback = (): void => {
		render(
			<AllTheProviders>
				<TraceFlamegraph
					filteredSpanIds={[]}
					isFilterActive={false}
					selectedSpan={undefined}
					totalSpansCount={10}
					loadingFallback={<div data-testid="flamegraph-fallback" />}
				/>
			</AllTheProviders>,
		);
	};

	beforeEach(() => {
		mockUseGetTraceFlamegraph.mockReset();
	});

	it('shows its loader while the query has not answered yet', () => {
		mockUseGetTraceFlamegraph.mockReturnValue(unansweredResult(null));

		renderWithFallback();

		expect(screen.getByTestId('flamegraph-fallback')).toBeInTheDocument();
		expect(screen.queryByTestId('flamegraph-canvas')).not.toBeInTheDocument();
	});

	it('keeps its loader until the spans have a layout', () => {
		mockUseGetTraceFlamegraph.mockReturnValue({
			data: { spans: [[{ spanId: 'root' }]] },
			isFetching: false,
			error: null,
		} as never);

		renderWithFallback();

		expect(screen.getByTestId('flamegraph-fallback')).toBeInTheDocument();
		expect(screen.queryByTestId('flamegraph-canvas')).not.toBeInTheDocument();
	});

	it('shows the error when the query fails before any data', () => {
		mockUseGetTraceFlamegraph.mockReturnValue(
			unansweredResult(new Error('Request failed with status code 500')),
		);

		renderWithFallback();

		expect(screen.getByTestId('trace-waterfall-error')).toBeInTheDocument();
		expect(screen.queryByTestId('flamegraph-fallback')).not.toBeInTheDocument();
	});
});
