import { Typography } from '@signozhq/ui/typography';

import styles from '../OAuthConsent.module.scss';

interface ConsentDetailProps {
	label: string;
	value: string;
	testId: string;
}

function ConsentDetail({
	label,
	value,
	testId,
}: ConsentDetailProps): JSX.Element {
	return (
		<div className={styles.detail}>
			<dt className={styles.detailLabel}>
				<Typography
					variant="label"
					size="base"
					weight="regular"
					color="secondary"
					as="span"
					textOverflow="wrap"
				>
					{label}
				</Typography>
			</dt>
			<dd className={styles.detailValue} data-testid={testId}>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="main"
					as="span"
					textOverflow="wrap"
				>
					{value}
				</Typography>
			</dd>
		</div>
	);
}

export default ConsentDetail;
