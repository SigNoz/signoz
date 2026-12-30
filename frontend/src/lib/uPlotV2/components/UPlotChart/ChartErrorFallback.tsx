import { Typography } from '@signozhq/ui/typography';

import styles from './ChartErrorFallback.module.scss';

/** Shown in place of a chart whose render threw. */
export default function ChartErrorFallback(): JSX.Element {
	return (
		<div className={styles.root} role="alert" data-testid="chart-error-fallback">
			<Typography
				variant="paragraph"
				size="small"
				weight="regular"
				color="secondary"
				as="span"
				textOverflow="wrap"
			>
				This chart could not be drawn.
			</Typography>
		</div>
	);
}
