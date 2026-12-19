import {
	type CSSProperties,
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import type { PrecisionOption } from 'lib/visualization/format/precision';
import cx from 'classnames';
import { useResizeObserver } from 'hooks/useDimensions';
import { DRILLDOWN_HINT } from 'lib/visualization/tooltip/hints';

import type { PanelThreshold } from '../../../../types/threshold';
import { HEADER_HEIGHT, LIST_PADDING_Y } from '../../constants';
import { useLabelFitter } from '../../hooks/useLabelFitter';
import { useTopListTooltip } from '../../hooks/useTopListTooltip';
import { useTopListVirtualizer } from '../../hooks/useTopListVirtualizer';
import type { TopListRow as TopListRowData } from '../../types';
import {
	getGridColumns,
	getNavigationTarget,
	getRowHeight,
	getWidestShare,
	getWidestValue,
	resolveRowColors,
	type RowColors,
} from '../../utils/rowDisplay';
import TopListHeader from '../TopListHeader/TopListHeader';
import TopListRow from '../TopListRow/TopListRow';
import TopListTooltip from '../TopListTooltip/TopListTooltip';

import styles from './TopList.module.scss';

const RESIZE_DEBOUNCE_MS = 100;

interface TopListProps {
	rows: TopListRowData[];
	/** What the values measure, named in each row's tooltip. */
	valueName: string;
	/** Heads the label column: the group-by keys behind each label. */
	labelName?: string;
	unit?: string;
	precision?: PrecisionOption;
	thresholds: PanelThreshold[];
	/** Bar color where no threshold recolours it; unset uses the accent. */
	barColor?: string;
	showRank?: boolean;
	showShare?: boolean;
	/** The actions for a row, docked under its tooltip once a click pins it. */
	renderActions?: (
		row: TopListRowData,
		colors: RowColors,
		dismiss: () => void,
	) => ReactNode;
}

function TopList({
	rows,
	valueName,
	labelName = '',
	unit,
	precision,
	thresholds,
	barColor,
	showRank = false,
	showShare = false,
	renderActions,
}: TopListProps): JSX.Element {
	const containerRef = useRef<HTMLDivElement>(null);
	const sizerBarRef = useRef<HTMLSpanElement>(null);
	const fitLabel = useLabelFitter(sizerBarRef);
	const tooltip = useTopListTooltip();
	const hoveredRow = useMemo(
		() =>
			tooltip.rowKey === null
				? undefined
				: rows.find((row) => row.key === tooltip.rowKey),
		[rows, tooltip.rowKey],
	);
	// A refresh that drops the pinned row lets go, or the invisible pin would block hover.
	const { isPinned, dismiss } = tooltip;
	useEffect((): void => {
		if (isPinned && !hoveredRow) {
			dismiss();
		}
	}, [isPinned, hoveredRow, dismiss]);
	const { height } = useResizeObserver(containerRef, RESIZE_DEBOUNCE_MS);
	const rowHeight = getRowHeight(rows.length, height - HEADER_HEIGHT);
	const { virtualItems, paddingTop, paddingBottom, focusRow } =
		useTopListVirtualizer({ count: rows.length, rowHeight, containerRef });
	const [focusedIndex, setFocusedIndex] = useState(0);
	// The focused row may be scrolled out of the rendered window; the list stays reachable by Tab.
	const tabStop = virtualItems.some(({ index }) => index === focusedIndex)
		? focusedIndex
		: virtualItems[0]?.index;

	const widestValue = useMemo(
		() => getWidestValue(rows, unit, precision),
		[rows, unit, precision],
	);
	const widestShare = useMemo(
		() => (showShare ? getWidestShare(rows) : ''),
		[rows, showShare],
	);

	const { pin } = tooltip;
	const handleSelect = useCallback(
		(
			row: TopListRowData,
			_colors: RowColors,
			coordinates: { x: number; y: number },
			keyboardTarget?: HTMLElement,
		): void => pin(row.key, coordinates, keyboardTarget),
		[pin],
	);
	const pinnedActions =
		tooltip.isPinned && hoveredRow && renderActions
			? renderActions(
					hoveredRow,
					resolveRowColors(hoveredRow.value, thresholds, unit, barColor),
					tooltip.dismiss,
				)
			: undefined;

	const handleNavigate = useCallback(
		(index: number, key: string): boolean => {
			const target = getNavigationTarget(index, key, rows.length);
			if (target === null) {
				return false;
			}
			focusRow(target);
			return true;
		},
		[rows.length, focusRow],
	);

	const listStyle = {
		'--row-height': `${rowHeight}px`,
		'--header-height': `${HEADER_HEIGHT}px`,
		gridTemplateColumns: getGridColumns(showRank, showShare),
		paddingTop: LIST_PADDING_Y / 2 + paddingTop,
		paddingBottom: LIST_PADDING_Y / 2 + paddingBottom,
	} as CSSProperties;

	return (
		<div
			ref={containerRef}
			data-testid="top-list-scroller"
			className={styles.container}
			onScroll={tooltip.dismiss}
			onMouseLeave={tooltip.hide}
			onMouseMove={tooltip.hideOffRow}
		>
			<ol
				ref={tooltip.listRef}
				data-testid="top-list"
				className={cx(styles.list, { [styles.inert]: tooltip.isPinned })}
				data-pinned={tooltip.isPinned}
				style={listStyle}
			>
				<TopListHeader
					valueName={valueName}
					labelName={labelName}
					showRank={showRank}
					showShare={showShare}
				/>
				<li aria-hidden className={styles.sizer}>
					{showRank && (
						<span className={styles.sizerMuted}>{String(rows.length)}</span>
					)}
					<span ref={sizerBarRef} className={styles.sizerBar} />
					{showShare && <span className={styles.sizerMuted}>{widestShare}</span>}
					<span className={styles.sizerValue}>{widestValue}</span>
				</li>
				{virtualItems.map(({ index }) => (
					<TopListRow
						key={rows[index].key}
						row={rows[index]}
						index={index}
						count={rows.length}
						isTabStop={index === tabStop}
						unit={unit}
						precision={precision}
						thresholds={thresholds}
						barColor={barColor}
						showRank={showRank}
						showShare={showShare}
						fitLabel={fitLabel}
						onHover={tooltip.show}
						onSelect={renderActions ? handleSelect : undefined}
						onNavigate={handleNavigate}
						onFocus={setFocusedIndex}
					/>
				))}
			</ol>
			{hoveredRow && (
				<tooltip.TooltipInPortal
					top={tooltip.top}
					left={tooltip.left}
					unstyled
					applyPositionStyle
					className={cx(styles.tooltip, { [styles.pinned]: tooltip.isPinned })}
				>
					<div ref={tooltip.tooltipRef}>
						<TopListTooltip
							row={hoveredRow}
							valueName={valueName}
							unit={unit}
							precision={precision}
							thresholds={thresholds}
							barColor={barColor}
							showShare={showShare}
							hint={renderActions ? DRILLDOWN_HINT : undefined}
							isPinned={tooltip.isPinned}
							actions={pinnedActions}
						/>
					</div>
				</tooltip.TooltipInPortal>
			)}
		</div>
	);
}

export default TopList;
