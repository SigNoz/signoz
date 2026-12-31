import { Fragment } from 'react';

import type { HeaderAction } from './DetailsHeader';

import styles from './HeaderActions.module.scss';

interface HeaderActionsProps {
	actions: HeaderAction[];
}

function HeaderActions({ actions }: HeaderActionsProps): JSX.Element {
	return (
		<div className={styles.actions}>
			{actions.map((action) => (
				<Fragment key={action.key}>{action.component}</Fragment>
			))}
		</div>
	);
}

export default HeaderActions;
