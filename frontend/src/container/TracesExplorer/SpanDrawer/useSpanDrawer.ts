import { PointerEvent, useCallback, useMemo, useState } from 'react';
import type { TableColumnDef } from 'components/TanStackTableView/types';
import { useRowNavigation } from 'components/TanStackTableView/useRowNavigation';
import { TracesTableRow } from 'container/TracesExplorer/TracesTable/getFieldColumn';
import type { TracesTableProps } from 'container/TracesExplorer/TracesTable/TracesTable';
import { useCloseOnOutsidePress } from 'hooks/useCloseOnOutsidePress';

import { OPEN_TRACE_COLUMN } from './openTraceColumn';
import type { SpanDrawerProps } from './SpanDrawer';
import { useSpanDrawerParams } from './useSpanDrawerParams';
import { findSpanRow } from './utils';

/**
 * The highlighted row that ↑/↓ step from: the last row opened from the list. It
 * stays while the drawer shows a span outside the list. The index tells
 * duplicate rows apart.
 */
type Anchor = { traceId: string; spanId: string; index: number };

type UseSpanDrawerResult = {
	tableProps: Pick<
		TracesTableProps,
		'onRowClick' | 'isRowActive' | 'activeRowIndex'
	>;
	/** Leading column that opens the trace page. */
	openTraceColumn: TableColumnDef<TracesTableRow>;
	drawerProps: SpanDrawerProps;
	/** `onPointerDownCapture` for the area a press keeps the drawer open in. */
	onPressInside: (event: PointerEvent) => void;
};

const toAnchor = (row: TracesTableRow, index: number): Anchor => ({
	traceId: String(row.trace_id),
	spanId: String(row.span_id),
	index,
});

export function useSpanDrawer(
	rows: TracesTableRow[],
	isListLoading: boolean,
): UseSpanDrawerResult {
	const [{ traceId, spanId }, setSpanDrawerParams] = useSpanDrawerParams();
	const isOpen = !!traceId && !!spanId;
	const [anchor, setAnchor] = useState<Anchor | null>(null);
	// The url can close the drawer too (Back, a new query).
	if (!isOpen && anchor) {
		setAnchor(null);
	}

	const anchorRowIndex = useMemo(
		() => (anchor ? findSpanRow(rows, anchor, anchor.index) : -1),
		[rows, anchor],
	);

	const openRowIndex = useMemo(() => {
		if (!traceId || !spanId) {
			return -1;
		}
		if (anchor?.traceId === traceId && anchor.spanId === spanId) {
			return anchorRowIndex;
		}
		return findSpanRow(rows, { traceId, spanId });
	}, [rows, traceId, spanId, anchor, anchorRowIndex]);

	// A span opened from the url (a link, a refresh) anchors ↑/↓ once its row loads.
	if (openRowIndex !== -1 && openRowIndex !== anchorRowIndex) {
		setAnchor(toAnchor(rows[openRowIndex], openRowIndex));
	}

	let activeRowIndex = -1;
	if (isOpen) {
		activeRowIndex = openRowIndex === -1 ? anchorRowIndex : openRowIndex;
	}

	const isRowActive = useCallback(
		(row: TracesTableRow): boolean => row === rows[activeRowIndex],
		[rows, activeRowIndex],
	);

	const openSpan = useCallback(
		(row: TracesTableRow, index: number): void => {
			const next = toAnchor(row, index);
			setAnchor(next);
			void setSpanDrawerParams({ traceId: next.traceId, spanId: next.spanId });
		},
		[setSpanDrawerParams],
	);

	const openRow = useCallback(
		(row: TracesTableRow): void => openSpan(row, rows.indexOf(row)),
		[openSpan, rows],
	);

	const closeDrawer = useCallback((): void => {
		setAnchor(null);
		void setSpanDrawerParams({ traceId: null, spanId: null });
	}, [setSpanDrawerParams]);

	const onPressInside = useCloseOnOutsidePress(isOpen, closeDrawer);

	const navigation = useRowNavigation({
		rows,
		activeIndex: activeRowIndex,
		onNavigate: openSpan,
	});

	return {
		tableProps: {
			onRowClick: openRow,
			isRowActive,
			activeRowIndex,
		},
		openTraceColumn: OPEN_TRACE_COLUMN,
		drawerProps: {
			traceId: isOpen ? traceId : null,
			spanId: isOpen ? spanId : null,
			row: rows[openRowIndex] ?? null,
			onClose: closeDrawer,
			navigation: activeRowIndex === -1 ? null : navigation,
			isListLoading,
		},
		onPressInside,
	};
}
