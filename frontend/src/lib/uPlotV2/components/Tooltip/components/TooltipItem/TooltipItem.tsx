import { Typography } from '@signozhq/ui/typography';

import { TooltipContentItem } from '../../../types';

import Styles from './TooltipItem.module.scss';

interface TooltipItemProps {
	item: TooltipContentItem;
	isItemActive: boolean;
	/** Heading above the row; the item's own by default. */
	groupLabel?: string;
	/** Draws a rule above the group label, for a group that follows another. */
	hasDivider?: boolean;
	containerTestId?: string;
	markerTestId?: string;
	contentTestId?: string;
}

export default function TooltipItem({
	item,
	isItemActive,
	groupLabel = item.groupLabel,
	hasDivider = false,
	containerTestId = 'uplot-tooltip-item',
	markerTestId = 'uplot-tooltip-item-marker',
	contentTestId = 'uplot-tooltip-item-content',
}: TooltipItemProps): JSX.Element {
	return (
		<>
			{groupLabel && (
				<div
					className={Styles.uplotTooltipGroupLabel}
					data-has-divider={hasDivider}
					data-testid="uplot-tooltip-group-label"
				>
					<Typography
						variant="code"
						size="small"
						weight="regular"
						color="tertiary"
						as="span"
						display="block"
						textOverflow="ellipsis"
					>
						{groupLabel}
					</Typography>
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
