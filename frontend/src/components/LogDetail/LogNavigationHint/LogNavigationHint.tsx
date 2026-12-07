import { ArrowDown, ArrowUp } from '@signozhq/icons';
import { Typography } from '@signozhq/ui/typography';

import styles from './LogNavigationHint.module.scss';

export function LogNavigationHint(): JSX.Element {
	return (
		<div className={styles.content}>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				as="span"
				textOverflow="wrap"
			>
				Use
			</Typography>
			<ArrowUp size={14} className={styles.icon} />
			<span>/</span>
			<ArrowDown size={14} className={styles.icon} />
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				as="span"
				textOverflow="wrap"
			>
				to view previous/next log
			</Typography>
		</div>
	);
}
