import { MousePointerClick } from '@signozhq/icons';
import { Typography } from '@signozhq/ui/typography';

import Styles from './TooltipFooter.module.scss';

export interface TooltipFooterProps {
	/** What a click does, such as "Click for more actions"; defaults to pinning. */
	hint?: string;
	canPin?: boolean;
}

/** The hint under a hovering tooltip; a pinned one has none. */
export default function TooltipFooter({
	hint,
	canPin = true,
}: TooltipFooterProps): JSX.Element | null {
	const text = hint ?? (canPin ? 'Click to pin the tooltip' : undefined);
	if (!text) {
		return null;
	}
	return (
		<div
			className={Styles.footer}
			role="status"
			data-testid="chart-tooltip-footer"
		>
			<Typography
				variant="paragraph"
				size="small"
				weight="regular"
				color="inherit"
				as="p"
				display="flex"
				gap={2}
				textOverflow="wrap"
			>
				<span className={Styles.pointerKey} aria-hidden="true">
					<MousePointerClick size={12} />
				</span>
				<span>{text}</span>
			</Typography>
		</div>
	);
}
