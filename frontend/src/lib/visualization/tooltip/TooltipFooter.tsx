import { MousePointerClick, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Kbd } from '@signozhq/ui/kbd';
import { DEFAULT_PIN_TOOLTIP_KEY } from 'lib/uPlotV2/plugins/TooltipPlugin/types';

import Styles from './TooltipFooter.module.scss';

export interface TooltipFooterProps {
	/** What a click does, such as "Click to drilldown". */
	hint?: string;
	canPin?: boolean;
	pinKey?: string;
	isPinned: boolean;
	onUnpin: () => void;
}

/** The hints under a tooltip, and the unpin button once it is pinned. */
export default function TooltipFooter({
	hint,
	canPin = true,
	pinKey = DEFAULT_PIN_TOOLTIP_KEY,
	isPinned,
	onUnpin,
}: TooltipFooterProps): JSX.Element | null {
	if (!hint && !canPin && !isPinned) {
		return null;
	}
	return (
		<div
			className={Styles.footer}
			role="status"
			data-testid="chart-tooltip-footer"
		>
			<div className={Styles.hintList}>
				{hint && (
					<div className={Styles.hint}>
						<span className={Styles.pointerKey} aria-hidden="true">
							<MousePointerClick size={12} />
						</span>
						<span>{hint}</span>
					</div>
				)}
				{isPinned ? (
					<div className={Styles.hint}>
						<span>Press</span>
						<Kbd value={pinKey} testId="chart-tooltip-pin-key" />
						<span>or</span>
						<Kbd value="Escape" testId="chart-tooltip-escape-key" />
						<span>to unpin</span>
					</div>
				) : (
					canPin && (
						<div className={Styles.hint}>
							<span>Press</span>
							<Kbd value={pinKey} testId="chart-tooltip-pin-key" />
							<span>to pin the tooltip</span>
						</div>
					)
				)}
			</div>

			{isPinned && (
				<Button
					variant="outlined"
					color="secondary"
					size="sm"
					onClick={onUnpin}
					aria-label="Unpin tooltip"
					testId="chart-tooltip-unpin"
					prefix={<X size={10} />}
				>
					<span>Unpin</span>
				</Button>
			)}
		</div>
	);
}
