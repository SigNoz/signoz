import type { CSSProperties } from 'react';

import { TooltipContentItem } from '../../../types';

import Styles from './TooltipItem.module.scss';

interface TooltipItemProps {
	item: TooltipContentItem;
	isItemActive: boolean;
	containerTestId?: string;
	markerTestId?: string;
	contentTestId?: string;
}

/** One series row: swatch, label, value. The active row is tinted in its colour. */
export default function TooltipItem({
	item,
	isItemActive,
	containerTestId = 'uplot-tooltip-item',
	markerTestId = 'uplot-tooltip-item-marker',
	contentTestId = 'uplot-tooltip-item-content',
}: TooltipItemProps): JSX.Element {
	return (
		<div
			className={Styles.row}
			style={{ '--series-color': item.color } as CSSProperties}
			data-is-active={isItemActive}
			data-testid={containerTestId}
		>
			<span
				className={Styles.swatch}
				data-is-legend-marker={true}
				data-testid={markerTestId}
			/>
			<div className={Styles.content} data-testid={contentTestId}>
				<span className={Styles.label} title={item.label}>
					{item.label}
				</span>
				<span className={Styles.value}>{item.tooltipValue}</span>
			</div>
		</div>
	);
}
