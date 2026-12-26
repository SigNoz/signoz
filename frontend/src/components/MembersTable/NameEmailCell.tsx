import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';

import styles from './MembersTable.module.scss';

interface NameEmailCellProps {
	name?: string;
	email: string;
}

function NameEmailCell({ name, email }: NameEmailCellProps): JSX.Element {
	return (
		<div className={styles.nameEmail}>
			{/* A button, so the row opens from the keyboard: Enter and Space click it, and the click reaches the row. */}
			<Button
				variant="link"
				color="secondary"
				size="md"
				aria-label={`View member ${name || email}`}
			>
				{name || email}
			</Button>
			{name && (
				<Tooltip title={email}>
					<span className={styles.email}>{email}</span>
				</Tooltip>
			)}
		</div>
	);
}

export default NameEmailCell;
