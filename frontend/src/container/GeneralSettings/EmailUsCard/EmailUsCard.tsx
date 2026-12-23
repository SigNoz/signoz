import { Card } from '@signozhq/ui/card';
import { Typography } from '@signozhq/ui/typography';
import { Info } from '@signozhq/icons';

import styles from './EmailUsCard.module.scss';

export default function EmailUsCard(): JSX.Element {
	return (
		<Card testId="email-us-card" padding={12} marginY={8}>
			<div className={styles.content}>
				<Info size={16} />
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					Please <a href="mailto:cloud-support@signoz.io"> email us </a> or connect
					with us via chat support to change the retention period.
				</Typography>
			</div>
		</Card>
	);
}
