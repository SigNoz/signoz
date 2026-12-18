import { ReactElement } from 'react';
import { Callout } from '@signozhq/ui/callout';
import { Typography } from '@signozhq/ui/typography';

import styles from './InviteMembers.module.scss';
import { InviteResult } from './types';

interface InviteResultsCalloutProps {
	color: 'success' | 'danger';
	icon: ReactElement;
	testId: string;
	title: string;
	items: Pick<InviteResult, 'email' | 'error'>[];
}

function InviteResultsCallout({
	color,
	icon,
	testId,
	title,
	items,
}: InviteResultsCalloutProps): JSX.Element {
	return (
		<div className={styles.callout}>
			<Callout color={color} size="sm" icon={icon} testId={testId}>
				<div className={styles.results}>
					<Typography
						variant="paragraph"
						size="small"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						{title}
					</Typography>
					<ul className={styles.resultsList}>
						{items.map(({ email, error }) => (
							<li key={email}>
								<Typography
									variant="paragraph"
									size="small"
									weight="regular"
									color="inherit"
									as="span"
									textOverflow="wrap"
								>
									{error ? `${email}: ${error}` : email}
								</Typography>
							</li>
						))}
					</ul>
				</div>
			</Callout>
		</div>
	);
}

export default InviteResultsCallout;
