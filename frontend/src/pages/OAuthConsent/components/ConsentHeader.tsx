import type { ReactNode } from 'react';
import { Typography } from '@signozhq/ui/typography';

import styles from '../OAuthConsent.module.scss';

interface ConsentHeaderProps {
	icon: ReactNode;
	title: string;
	description: string;
}

function ConsentHeader({
	icon,
	title,
	description,
}: ConsentHeaderProps): JSX.Element {
	return (
		<div className={styles.header}>
			<div className={styles.headerIcon}>{icon}</div>
			<Typography
				variant="label"
				size="large"
				weight="bold"
				color="main"
				as="h1"
				align="center"
				textOverflow="wrap"
			>
				{title}
			</Typography>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				as="p"
				align="center"
				textOverflow="wrap"
			>
				{description}
			</Typography>
		</div>
	);
}

export default ConsentHeader;
