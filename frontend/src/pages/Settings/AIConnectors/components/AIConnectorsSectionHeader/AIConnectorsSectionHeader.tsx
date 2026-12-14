import { Typography } from '@signozhq/ui/typography';

import styles from './AIConnectorsSectionHeader.module.scss';

interface AIConnectorsSectionHeaderProps {
	title: string;
	count: number;
}

export default function AIConnectorsSectionHeader({
	title,
	count,
}: AIConnectorsSectionHeaderProps): JSX.Element {
	return (
		<div className={styles.sectionHeader}>
			<Typography
				as="h2"
				variant="label"
				size="medium"
				weight="medium"
				color="main"
				textOverflow="wrap"
			>
				{title}
			</Typography>
			<Typography
				as="span"
				variant="label"
				size="base"
				weight="regular"
				color="tertiary"
				textOverflow="visible"
			>
				{count}
			</Typography>
		</div>
	);
}
