import { useGetTraceSummary } from 'api/generated/services/tracedetail';
import { TracesTableRow } from 'container/TracesExplorer/TracesTable/getFieldColumn';
import { act, render } from 'tests/test-utils';

import { SPAN_DEBOUNCE_MS } from '../constants';
import SpanDrawer from '../SpanDrawer';

jest.mock('api/generated/services/tracedetail', () => {
	const actual = jest.requireActual<
		typeof import('api/generated/services/tracedetail')
	>('api/generated/services/tracedetail');
	return {
		...actual,
		useGetTraceSummary: jest.fn(actual.useGetTraceSummary),
	};
});

const rowOf = (name: string): TracesTableRow => ({
	id: `row-${name}`,
	name,
	timestamp: '2024-07-19T08:39:58.735245Z',
	trace_id: `trace-${name}`,
	span_id: `span-${name}`,
	resource: { 'service.name': 'frontend' },
});

const drawerOn = (name: string): JSX.Element => {
	const row = rowOf(name);
	return (
		<SpanDrawer
			traceId={String(row.trace_id)}
			spanId={String(row.span_id)}
			row={row}
			onClose={jest.fn()}
			navigation={null}
			isListLoading={false}
		/>
	);
};

/** Trace ids the drawer turned the summary query on for, in order. */
const summaryTraceIds = (): string[] => [
	...new Set(
		jest
			.mocked(useGetTraceSummary)
			.mock.calls.filter(([, options]) => options?.query?.enabled)
			.map(([params]) => params.traceID),
	),
];

describe('SpanDrawer', () => {
	beforeEach(() => {
		jest.useFakeTimers();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('loads only the span a quick run of steps stops on', () => {
		const { rerender } = render(drawerOn('a'));

		rerender(drawerOn('b'));
		rerender(drawerOn('c'));
		rerender(drawerOn('d'));
		act(() => {
			jest.advanceTimersByTime(SPAN_DEBOUNCE_MS);
		});

		expect(summaryTraceIds()).toStrictEqual(['trace-a', 'trace-b', 'trace-d']);
	});
});
