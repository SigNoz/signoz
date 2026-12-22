import { act, renderHook } from 'tests/test-utils';
import { TracesTableRow } from 'container/TracesExplorer/TracesTable/getFieldColumn';

import { SPAN_DEBOUNCE_MS } from '../constants';
import { OpenSpan } from '../types';
import { useDebouncedSpan } from '../useDebouncedSpan';

const rowOf = (spanId: string): TracesTableRow => ({
	id: `row-${spanId}`,
	trace_id: `trace-${spanId}`,
	span_id: spanId,
});

const openOf = (spanId: string): OpenSpan => ({
	traceId: `trace-${spanId}`,
	spanId,
	row: rowOf(spanId),
});

const CLOSED: OpenSpan = { traceId: null, spanId: null, row: null };

const renderDebouncedSpan = (initial: OpenSpan) =>
	renderHook(({ open }: { open: OpenSpan }) => useDebouncedSpan(open), {
		initialProps: { open: initial },
	});

describe('useDebouncedSpan', () => {
	beforeEach(() => {
		jest.useFakeTimers();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('shows the first step after opening at once', () => {
		const { result, rerender } = renderDebouncedSpan(CLOSED);

		rerender({ open: openOf('a') });
		rerender({ open: openOf('b') });

		expect(result.current).toStrictEqual({ ...openOf('b'), isDebouncing: false });
	});

	it('shows a step after a pause at once', () => {
		const { result, rerender } = renderDebouncedSpan(openOf('a'));
		rerender({ open: openOf('b') });

		act(() => {
			jest.advanceTimersByTime(SPAN_DEBOUNCE_MS);
		});
		rerender({ open: openOf('c') });

		expect(result.current).toStrictEqual({ ...openOf('c'), isDebouncing: false });
	});

	it('waits until a run of quick steps stops, then shows the last one', () => {
		const { result, rerender } = renderDebouncedSpan(openOf('a'));
		rerender({ open: openOf('b') });

		rerender({ open: openOf('c') });
		expect(result.current).toStrictEqual({ ...openOf('b'), isDebouncing: true });

		act(() => {
			jest.advanceTimersByTime(SPAN_DEBOUNCE_MS - 50);
		});
		rerender({ open: openOf('d') });
		act(() => {
			jest.advanceTimersByTime(SPAN_DEBOUNCE_MS - 1);
		});
		expect(result.current.spanId).toBe('b');

		act(() => {
			jest.advanceTimersByTime(1);
		});
		expect(result.current).toStrictEqual({ ...openOf('d'), isDebouncing: false });
	});

	it('closes and reopens without waiting', () => {
		const { result, rerender } = renderDebouncedSpan(openOf('a'));

		rerender({ open: CLOSED });
		expect(result.current).toStrictEqual({ ...CLOSED, isDebouncing: false });

		rerender({ open: openOf('b') });
		expect(result.current).toStrictEqual({ ...openOf('b'), isDebouncing: false });
	});

	it('passes a refetched row of the shown span straight through', () => {
		const { result, rerender } = renderDebouncedSpan(openOf('a'));
		const refetched = { ...openOf('a'), row: { ...rowOf('a'), name: 'new' } };

		rerender({ open: refetched });

		expect(result.current.row).toBe(refetched.row);
		expect(result.current.isDebouncing).toBe(false);
	});
});
