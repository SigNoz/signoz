import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { forwardRef, useImperativeHandle, useRef } from 'react';

import TanStackCustomTableRow from './TanStackCustomTableRow';
import type { FlatItem, TableRowContext, VirtualTableHandle } from './types';
import { useEndReached } from './useEndReached';
import { useRowVirtualizer } from './useRowVirtualizer';
import VirtualTableSpacer from './VirtualTableSpacer';

import tableStyles from './TanStackTable.module.scss';

const SCROLLER_STYLE: CSSProperties = {
	height: '100%',
	outline: 'none',
	overflowY: 'auto',
	overflowAnchor: 'none',
	position: 'relative',
};

/** Out of flow, so the rows never stretch the scroller. */
const VIEWPORT_STYLE: CSSProperties = {
	position: 'absolute',
	top: 0,
	width: '100%',
	height: '100%',
};

const HEAD_STYLE: CSSProperties = { position: 'sticky', top: 0, zIndex: 1 };

interface VirtualTableProps<TData, TItemKey> {
	items: FlatItem<TData>[];
	context: TableRowContext<TData, TItemKey>;
	colGroup: ReactNode;
	header: ReactNode;
	emptyRow?: ReactNode;
	onEndReached?: (index: number) => void;
	scrollerProps?: Omit<HTMLAttributes<HTMLDivElement>, 'data'>;
	className?: string;
	style?: CSSProperties;
	testId?: string;
}

function VirtualTableInner<TData, TItemKey = string>(
	{
		items,
		context,
		colGroup,
		header,
		emptyRow,
		onEndReached,
		scrollerProps,
		className,
		style,
		testId,
	}: VirtualTableProps<TData, TItemKey>,
	ref: React.ForwardedRef<VirtualTableHandle>,
): JSX.Element {
	const scrollerRef = useRef<HTMLDivElement>(null);
	const headRef = useRef<HTMLTableSectionElement>(null);

	const virtualizer = useRowVirtualizer({
		count: items.length,
		scrollerRef,
		headRef,
	});

	useImperativeHandle(
		ref,
		(): VirtualTableHandle => ({
			scrollToIndex: ({ index, align = 'start', behavior }): void =>
				virtualizer.scrollToIndex(index, { align, behavior }),
			scrollTo: (options): void => scrollerRef.current?.scrollTo(options),
			scrollBy: (options): void => scrollerRef.current?.scrollBy(options),
		}),
		[virtualizer],
	);

	const virtualRows = virtualizer.getVirtualItems();
	const lastRow = virtualRows[virtualRows.length - 1];

	useEndReached({ items, lastRenderedIndex: lastRow?.index, onEndReached });

	return (
		<div
			ref={scrollerRef}
			// eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
			tabIndex={0}
			{...scrollerProps}
			className={className}
			style={{ ...SCROLLER_STYLE, ...style }}
			data-testid={testId}
			data-table-scroller
		>
			<div style={VIEWPORT_STYLE}>
				<table className={tableStyles.tanStackTable}>
					{colGroup}
					{header && (
						<thead ref={headRef} style={HEAD_STYLE}>
							{header}
						</thead>
					)}
					{emptyRow}
					<tbody>
						<VirtualTableSpacer height={virtualRows[0]?.start ?? 0} />
						{virtualRows.map(({ index }) => (
							<TanStackCustomTableRow
								key={index}
								measureRef={virtualizer.measureElement}
								item={items[index]}
								context={context}
								data-index={index}
							/>
						))}
						<VirtualTableSpacer
							height={virtualizer.getTotalSize() - (lastRow?.end ?? 0)}
						/>
					</tbody>
				</table>
			</div>
		</div>
	);
}

const VirtualTable = forwardRef(VirtualTableInner) as <
	TData,
	TItemKey = string,
>(
	props: VirtualTableProps<TData, TItemKey> & {
		ref?: React.Ref<VirtualTableHandle>;
	},
) => JSX.Element;

export default VirtualTable;
