import { createRef } from 'react';

import { fireEvent, render, screen, waitFor } from 'tests/test-utils';
import { mockVirtualListLayout } from 'tests/virtualListLayout';

import type { VirtualListHandle, VirtualListProps } from '../types';
import VirtualList from '../VirtualList';

interface Row {
	id: string;
}

const VIEWPORT = 200;
const ITEM = 20;

const makeRows = (from: number, to: number): Row[] =>
	Array.from({ length: to - from }, (_, index) => ({
		id: `row-${from + index}`,
	}));

const rowContent = (_: number, row: Row): JSX.Element => (
	<span data-testid={row.id}>{row.id}</span>
);
const rowKey = (_: number, row: Row): string => row.id;

type ListProps = Partial<VirtualListProps<Row>> & {
	listRef?: React.Ref<VirtualListHandle>;
};

function List({ listRef, ...props }: ListProps): JSX.Element {
	return (
		<VirtualList<Row>
			ref={listRef}
			data-testid="list"
			data={makeRows(0, 100)}
			itemContent={rowContent}
			getItemKey={rowKey}
			estimatedItemSize={ITEM}
			overscan={0}
			{...props}
		/>
	);
}

const scrollTo = (top: number): void => {
	const list = screen.getByTestId('list');
	list.scrollTop = top;
	fireEvent.scroll(list);
};

describe('VirtualList', () => {
	mockVirtualListLayout({ viewportHeight: VIEWPORT, itemHeight: ITEM });

	it('mounts only the rows in view, and others as it scrolls', () => {
		render(<List />);
		expect(screen.getByTestId('row-0')).toBeInTheDocument();
		expect(screen.queryByTestId('row-50')).not.toBeInTheDocument();

		scrollTo(50 * ITEM);
		expect(screen.getByTestId('row-50')).toBeInTheDocument();
		expect(screen.queryByTestId('row-0')).not.toBeInTheDocument();
	});

	it('does not render a row again while it stays mounted', () => {
		const itemContent = jest.fn(rowContent);
		const data = makeRows(0, 100);
		render(<List data={data} itemContent={itemContent} overscan={5} />);
		scrollTo(3 * ITEM);

		const firstRowCalls = itemContent.mock.calls.filter(([index]) => index === 0);
		expect(firstRowCalls).toHaveLength(1);
	});

	it('renders the header and the footer around the rows', () => {
		render(
			<List
				header={<div data-testid="header" />}
				footer={<div data-testid="footer" />}
			/>,
		);
		const row = screen.getByTestId('row-0');
		expect(
			screen.getByTestId('header').compareDocumentPosition(row) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
		expect(
			row.compareDocumentPosition(screen.getByTestId('footer')) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});

	it('reports the end once per row count', () => {
		const onEndReached = jest.fn();
		const { rerender } = render(<List onEndReached={onEndReached} />);
		expect(onEndReached).not.toHaveBeenCalled();

		scrollTo(100 * ITEM);
		expect(onEndReached).toHaveBeenCalledTimes(1);
		expect(onEndReached).toHaveBeenLastCalledWith(99);

		rerender(<List onEndReached={onEndReached} data={makeRows(0, 102)} />);
		expect(onEndReached).toHaveBeenCalledTimes(2);
		expect(onEndReached).toHaveBeenLastCalledWith(101);
	});

	it('reports the start when the first row mounts', () => {
		const onStartReached = jest.fn();
		render(
			<List initialLocation={{ index: 50 }} onStartReached={onStartReached} />,
		);
		expect(onStartReached).not.toHaveBeenCalled();

		scrollTo(0);
		expect(onStartReached).toHaveBeenCalledTimes(1);
	});

	it('opens on the initial location', () => {
		render(<List initialLocation={{ index: 50 }} />);
		expect(screen.getByTestId('list').scrollTop).toBe(50 * ITEM);
		expect(screen.getByTestId('row-50')).toBeInTheDocument();
	});

	it('opens on the last row, aligned to the end', () => {
		render(<List initialLocation={{ index: 'LAST', align: 'end' }} />);
		expect(screen.getByTestId('list').scrollTop).toBe(100 * ITEM - VIEWPORT);
	});

	it('scrolls to a row through its handle', () => {
		const listRef = createRef<VirtualListHandle>();
		render(<List listRef={listRef} />);

		listRef.current?.scrollToIndex({ index: 50, align: 'center' });
		expect(screen.getByTestId('list').scrollTop).toBe(
			50 * ITEM - (VIEWPORT - ITEM) / 2,
		);

		listRef.current?.scrollToIndex({ index: 'LAST', align: 'end' });
		expect(screen.getByTestId('list').scrollTop).toBe(100 * ITEM - VIEWPORT);
	});

	it('keeps the row being read in place when rows are added above it', () => {
		const { rerender } = render(
			<List data={makeRows(20, 100)} keepPositionOnPrepend />,
		);
		scrollTo(5);

		rerender(<List data={makeRows(0, 100)} keepPositionOnPrepend />);
		expect(screen.getByTestId('list').scrollTop).toBe(20 * ITEM + 5);
		expect(screen.getByTestId('row-20')).toBeInTheDocument();
		expect(screen.queryByTestId('row-0')).not.toBeInTheDocument();
	});

	it('stays where it is when rows are added below its end', () => {
		const { rerender } = render(<List keepPositionOnPrepend />);
		const end = 100 * ITEM - VIEWPORT;
		scrollTo(end);

		rerender(<List data={makeRows(0, 120)} keepPositionOnPrepend />);
		expect(screen.getByTestId('list').scrollTop).toBe(end);
	});

	it('tells when it leaves and reaches the bottom', async () => {
		const onAtBottomChange = jest.fn();
		render(<List atBottomThreshold={30} onAtBottomChange={onAtBottomChange} />);

		scrollTo(100 * ITEM - VIEWPORT - 30);
		await waitFor(() => expect(onAtBottomChange).toHaveBeenLastCalledWith(true));

		scrollTo(100 * ITEM - VIEWPORT - 31);
		await waitFor(() => expect(onAtBottomChange).toHaveBeenLastCalledWith(false));
	});

	it('reports the height of all its rows', () => {
		const onTotalSizeChange = jest.fn();
		render(
			<List
				data={makeRows(0, 5)}
				estimatedItemSize={50}
				gap={4}
				onTotalSizeChange={onTotalSizeChange}
			/>,
		);
		expect(onTotalSizeChange).toHaveBeenLastCalledWith(5 * ITEM + 4 * 4);
	});
});
