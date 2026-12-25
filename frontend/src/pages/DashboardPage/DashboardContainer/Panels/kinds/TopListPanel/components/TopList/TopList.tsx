import {
	type CSSProperties,
	useCallback,
	useMemo,
	useRef,
	useState,
} from 'react';
import type { PrecisionOption } from 'components/Graph/types';
import { useResizeObserver } from 'hooks/useDimensions';
import TooltipFooter from 'lib/visualization/panels/components/TooltipFooter';

import type { PanelThreshold } from '../../../../types/threshold';
import { HEADER_HEIGHT, LIST_PADDING_Y } from '../../constants';
import { useLabelFitter } from '../../hooks/useLabelFitter';
import PortalTooltip from 'lib/visualization/components/PortalTooltip/PortalTooltip';
import { useTopListTooltip } from '../../hooks/useTopListTooltip';
import { useTopListVirtualizer } from '../../hooks/useTopListVirtualizer';
import type { TopListRow as TopListRowData } from '../../types';
import {
	getGridColumns,
	getNavigationTarget,
	getRowHeight,
	getWidestShare,
	getWidestValue,
	type RowColors,
} from '../../utils/rowDisplay';
import TopListHeader from '../TopListHeader/TopListHeader';
import TopListRow from '../TopListRow/TopListRow';
import TopListTooltip from '../TopListTooltip/TopListTooltip';

import styles from './TopList.module.scss';

const RESIZE_DEBOUNCE_MS = 100;

/** Above the dashboard grid, like the chart tooltips. */
const TOOLTIP_Z_INDEX = 1000;

interface TopListProps {
	/** Identifies the panel in tooltip analytics. */
	panelId: string;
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
	onSelect?: (
		row: TopListRowData,
		colors: RowColors,
		coordinates: { x: number; y: number },
	) => void;
}

function TopList({
	panelId,
	rows,
	valueName,
	labelName = '',
	unit,
	precision,
	thresholds,
	barColor,
	showRank = false,
	showShare = false,
	onSelect,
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
			onScroll={tooltip.hide}
			onMouseLeave={tooltip.hide}
			onMouseMove={tooltip.hideOffRow}
		>
			<ol
				ref={tooltip.listRef}
				data-testid="top-list"
				className={styles.list}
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
						onSelect={onSelect}
						onNavigate={handleNavigate}
						onFocus={setFocusedIndex}
					/>
				))}
			</ol>
			{hoveredRow && (
				<PortalTooltip
					containerBounds={tooltip.containerBounds}
					top={tooltip.top}
					left={tooltip.left}
					zIndex={TOOLTIP_Z_INDEX}
					className={styles.tooltip}
				>
					<TopListTooltip
						row={hoveredRow}
						valueName={valueName}
						unit={unit}
						precision={precision}
						thresholds={thresholds}
						barColor={barColor}
						showShare={showShare}
						footer={
							onSelect && (
								<TooltipFooter
									id={panelId}
									isPinned={false}
									canPin={false}
									dismiss={tooltip.hide}
								/>
							)
						}
					/>
				</PortalTooltip>
			)}
		</div>
	);
}

export default TopList;
