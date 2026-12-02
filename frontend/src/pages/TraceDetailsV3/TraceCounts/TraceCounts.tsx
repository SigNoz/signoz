import { ChartNoAxesGantt, TriangleAlert } from '@signozhq/icons';
import { Typography } from '@signozhq/ui/typography';
import cx from 'classnames';

import styles from './TraceCounts.module.scss';

type TraceCountsProps = {
	totalSpansCount: number | undefined;
	totalErrorSpansCount: number | undefined;
};

/** The trace's span and error counts. */
function TraceCounts({
	totalSpansCount,
	totalErrorSpansCount,
}: TraceCountsProps): JSX.Element | null {
	if (!totalSpansCount) {
		return null;
	}

	return (
		<span className={styles.counts} data-testid="trace-counts">
			<span className={styles.countItem}>
				<ChartNoAxesGantt size={13} />
				<Typography
					variant="paragraph"
					size="small"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="visible"
				>
					Spans: {totalSpansCount}
				</Typography>
			</span>
			<span
				className={cx(styles.countItem, {
					[styles.hasErrors]: (totalErrorSpansCount ?? 0) > 0,
				})}
			>
				<TriangleAlert size={13} />
				<Typography
					variant="paragraph"
					size="small"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="visible"
				>
					Errors:{' '}
					{totalErrorSpansCount ?? <span className="translate-safe">{0}</span>}
				</Typography>
			</span>
		</span>
	);
}

export default TraceCounts;
