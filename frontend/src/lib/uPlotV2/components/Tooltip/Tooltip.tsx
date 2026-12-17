import { useMemo, useState } from 'react';
import cx from 'classnames';

import { TooltipProps } from '../types';
import TooltipHeader from './components/TooltipHeader/TooltipHeader';
import TooltipList from './components/TooltipList/TooltipList';
import TooltipSearch from './components/TooltipSearch/TooltipSearch';

import Styles from './Tooltip.module.scss';

/**
 * The window header, then every series at the cursor with the active one first.
 * Docked (pinned), the list gets a filter and its rows move the focus, and the
 * actions for the active series render below it.
 */
export default function Tooltip({
	id,
	uPlotInstance,
	timezone,
	content,
	dataIndexes,
	seriesIndex,
	showTooltipHeader = true,
	isPinned,
	renderTooltipFooter,
	renderTooltipActions,
	dismiss,
}: TooltipProps): JSX.Element {
	const [query, setQuery] = useState('');

	const rows = useMemo(() => {
		const items = content ?? [];
		const active = items.filter((item) => item.isActive);
		const ordered = [...active, ...items.filter((item) => !item.isActive)];
		const term = isPinned ? query.trim().toLocaleLowerCase() : '';
		return term
			? ordered.filter((item) => item.label.toLocaleLowerCase().includes(term))
			: ordered;
	}, [content, isPinned, query]);

	const activeItem = content?.find((item) => item.isActive) ?? null;
	const dataIndex =
		seriesIndex == null ? null : (dataIndexes[seriesIndex] ?? null);
	const xValue =
		dataIndex == null ? null : (uPlotInstance.data[0]?.[dataIndex] ?? null);

	// Focus follows the row; uPlot then re-renders this tooltip around the new series.
	const selectRow = (index: number): void => {
		const row = rows[index];
		if (row?.seriesIndex != null) {
			uPlotInstance.setSeries(row.seriesIndex, { focus: true });
		}
	};

	return (
		<div
			className={cx(Styles.container, {
				[Styles.pinned]: isPinned,
			})}
			data-testid="uplot-tooltip-container"
		>
			{showTooltipHeader && (
				<TooltipHeader
					uPlotInstance={uPlotInstance}
					timezone={timezone}
					showTooltipHeader={showTooltipHeader}
					isPinned={isPinned}
				/>
			)}

			{isPinned && (
				<TooltipSearch
					value={query}
					placeholder="Search time series..."
					onChange={setQuery}
				/>
			)}

			{rows.length > 0 ? (
				<TooltipList
					id={id}
					content={rows}
					highlightActive
					onItemClick={isPinned ? selectRow : undefined}
				/>
			) : (
				isPinned && (
					<div className={Styles.empty} data-testid="uplot-tooltip-empty">
						No matching time series
					</div>
				)
			)}

			{isPinned &&
				renderTooltipActions?.({
					seriesIndex,
					seriesLabel: activeItem?.label ?? '',
					xValue,
					seriesColor: activeItem?.color,
					dismiss,
				})}

			{renderTooltipFooter && renderTooltipFooter({ isPinned, dismiss })}
		</div>
	);
}
