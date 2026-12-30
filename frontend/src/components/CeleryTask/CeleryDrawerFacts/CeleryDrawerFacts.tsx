import { Fragment } from 'react';
import { Divider } from '@signozhq/ui/divider';
import { Typography } from '@signozhq/ui/typography';

import styles from './CeleryDrawerFacts.module.scss';

interface CeleryDrawerFact {
	key: string;
	value: string | number;
}

interface CeleryDrawerFactsProps {
	facts: CeleryDrawerFact[];
}

function CeleryDrawerFacts({ facts }: CeleryDrawerFactsProps): JSX.Element {
	return (
		<div className={styles.facts} data-testid="celery-drawer-facts">
			{facts.map(({ key, value }, index) => (
				<Fragment key={key}>
					{index > 0 && <Divider orientation="vertical" />}
					<Typography
						variant="paragraph"
						size="small"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
					>
						{value}
					</Typography>
				</Fragment>
			))}
		</div>
	);
}

export default CeleryDrawerFacts;
