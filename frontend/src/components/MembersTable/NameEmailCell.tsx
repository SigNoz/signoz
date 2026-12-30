import { Tooltip } from '@signozhq/ui/tooltip';

import styles from './MembersTable.module.scss';

interface NameEmailCellProps {
	name?: string;
	email: string;
}

function NameEmailCell({ name, email }: NameEmailCellProps): JSX.Element {
	return (
		<div className={styles.nameEmail}>
			{name && (
				<span className={styles.name} title={name}>
					{name}
				</span>
			)}
			<Tooltip title={email}>
				<span className={styles.email}>{email}</span>
			</Tooltip>
		</div>
	);
}

export default NameEmailCell;
