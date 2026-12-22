import { TooltipContentItem } from '../../../types';

import Styles from './TooltipItem.module.scss';

interface TooltipItemProps {
	item: TooltipContentItem;
	isItemActive: boolean;
	/** Draws a rule above the group label, for a group that follows another. */
	hasDivider?: boolean;
	containerTestId?: string;
	markerTestId?: string;
	contentTestId?: string;
}

export default function TooltipItem({
	item,
	isItemActive,
	hasDivider = false,
	containerTestId = 'uplot-tooltip-item',
	markerTestId = 'uplot-tooltip-item-marker',
	contentTestId = 'uplot-tooltip-item-content',
}: TooltipItemProps): JSX.Element {
	return (
		<>
			{item.groupLabel && (
				<div
					className={Styles.uplotTooltipGroupLabel}
					data-has-divider={hasDivider}
					data-testid="uplot-tooltip-group-label"
				>
					{item.groupLabel}
				</div>
			)}
			<div
				className={Styles.uplotTooltipItem}
				data-is-active={isItemActive}
				data-testid={containerTestId}
			>
				<div
					className={Styles.uplotTooltipItemMarker}
					style={{ borderColor: item.color, backgroundColor: item.color }}
					data-is-legend-marker={true}
					data-testid={markerTestId}
				/>
				<div
					className={Styles.uplotTooltipItemContent}
					style={{ color: item.color }}
					data-testid={contentTestId}
				>
					<span className={Styles.uplotTooltipItemLabel} title={item.label}>
						{item.label}
					</span>
					<span
						className={Styles.uplotTooltipItemContentSeparator}
						style={{ borderColor: item.color }}
					/>
					<span className={Styles.uplotTooltipItemValue}>{item.tooltipValue}</span>
				</div>
			</div>
		</>
	);
}
