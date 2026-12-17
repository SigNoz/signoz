import { useMemo } from 'react';
import cx from 'classnames';

import { TooltipProps } from '../types';
import TooltipHeader from './components/TooltipHeader/TooltipHeader';
import TooltipList from './components/TooltipList/TooltipList';

import Styles from './Tooltip.module.scss';

/** The window header, then every series at the cursor with the active one first. */
export default function Tooltip({
	id,
	uPlotInstance,
	timezone,
	content,
	showTooltipHeader = true,
	isPinned,
	renderTooltipFooter,
	dismiss,
}: TooltipProps): JSX.Element {
	const rows = useMemo(() => {
		const items = content ?? [];
		const active = items.filter((item) => item.isActive);
		return [...active, ...items.filter((item) => !item.isActive)];
	}, [content]);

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

			{rows.length > 0 && <TooltipList id={id} content={rows} highlightActive />}

			{renderTooltipFooter && renderTooltipFooter({ isPinned, dismiss })}
		</div>
	);
}
