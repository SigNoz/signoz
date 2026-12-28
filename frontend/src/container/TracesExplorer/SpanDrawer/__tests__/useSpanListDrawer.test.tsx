import { ReactNode } from 'react';
import { act, AllTheProviders, renderHook } from 'tests/test-utils';
import { TracesTableRow } from 'container/TracesExplorer/TracesTable/getFieldColumn';
import { useSelectedSpanId } from 'pages/TraceDetailsV3/hooks/useSelectedSpanId';

import { useSpanListDrawer } from '../useSpanListDrawer';

const rows: TracesTableRow[] = [
	{ id: 'row-a', trace_id: 'trace-1', span_id: 'span-a' },
	{ id: 'row-b', trace_id: 'trace-1', span_id: 'span-b' },
];

const renderSpanListDrawer = (
	initialRows: TracesTableRow[],
	initialRoute = '/',
) =>
	renderHook(
		({ current }: { current: TracesTableRow[] }) => ({
			drawer: useSpanListDrawer(current, false),
			setSpanId: useSelectedSpanId()[1],
		}),
		{
			initialProps: { current: initialRows },
			wrapper: function Wrapper({ children }: { children: ReactNode }) {
				return (
					<AllTheProviders initialRoute={initialRoute}>{children}</AllTheProviders>
				);
			},
		},
	);

describe('useSpanListDrawer', () => {
	it('opens the span the url names, with ↑/↓ from its row', () => {
		const { result } = renderSpanListDrawer(
			rows,
			'/?traceId=trace-1&spanId=span-b',
		);

		expect(result.current.drawer.drawerProps.row).toBe(rows[1]);
		expect(result.current.drawer.tableProps.activeRowIndex).toBe(1);

		act(() => result.current.drawer.drawerProps.navigation?.goToPrev());
		expect(result.current.drawer.drawerProps.spanId).toBe('span-a');
	});

	it('keeps a span open after its row leaves the list, without ↑/↓', () => {
		const { result, rerender } = renderSpanListDrawer(rows);

		act(() => result.current.drawer.tableProps.onRowClick?.(rows[1]));
		expect(result.current.drawer.drawerProps.navigation).not.toBeNull();

		rerender({ current: [rows[0]] });
		expect(result.current.drawer.drawerProps).toMatchObject({
			traceId: 'trace-1',
			spanId: 'span-b',
			row: null,
			navigation: null,
		});
	});

	it('keeps ↑/↓ on the last list row while the url names a span outside the list', () => {
		const { result } = renderSpanListDrawer(rows);

		act(() => result.current.drawer.tableProps.onRowClick?.(rows[0]));
		act(() => result.current.setSpanId('span-b'));
		act(() => result.current.setSpanId('span-outside'));

		expect(result.current.drawer.drawerProps.row).toBeNull();
		expect(result.current.drawer.tableProps.activeRowIndex).toBe(1);

		act(() => result.current.drawer.drawerProps.navigation?.goToPrev());
		expect(result.current.drawer.drawerProps.spanId).toBe('span-a');
	});

	it('follows the open row when a refetch moves it', () => {
		const spanB = { id: 'row-b', trace_id: 'trace-1', span_id: 'span-b' };
		const spanBCopy = {
			id: 'row-b-copy',
			trace_id: 'trace-1',
			span_id: 'span-b',
		};
		const spanA = { id: 'row-a', trace_id: 'trace-1', span_id: 'span-a' };
		const { result, rerender } = renderSpanListDrawer([spanA, spanB]);

		act(() => result.current.drawer.tableProps.onRowClick?.(spanB));
		rerender({ current: [spanB, spanA, spanBCopy] });
		rerender({ current: [spanB, spanBCopy, spanA] });

		expect(result.current.drawer.tableProps.activeRowIndex).toBe(0);
	});

	it('steps past a span stored twice', () => {
		const withDuplicate: TracesTableRow[] = [
			{ id: 'row-a', trace_id: 'trace-1', span_id: 'span-a' },
			{ id: 'row-a-copy', trace_id: 'trace-1', span_id: 'span-a' },
			{ id: 'row-b', trace_id: 'trace-1', span_id: 'span-b' },
		];
		const { result } = renderSpanListDrawer(withDuplicate);

		act(() => result.current.drawer.tableProps.onRowClick?.(withDuplicate[0]));
		act(() => result.current.drawer.drawerProps.navigation?.goToNext());
		expect(result.current.drawer.tableProps.activeRowIndex).toBe(1);

		act(() => result.current.drawer.drawerProps.navigation?.goToNext());
		expect(result.current.drawer.drawerProps.spanId).toBe('span-b');
	});

	it('forgets the ↑/↓ row once the url closes the drawer', () => {
		const { result } = renderSpanListDrawer(rows);

		act(() => result.current.drawer.tableProps.onRowClick?.(rows[1]));
		act(() => result.current.setSpanId(null));
		act(() => result.current.setSpanId('span-outside'));

		expect(result.current.drawer.drawerProps.spanId).toBe('span-outside');
		expect(result.current.drawer.tableProps.activeRowIndex).toBe(-1);
		expect(result.current.drawer.drawerProps.navigation).toBeNull();
	});
});
