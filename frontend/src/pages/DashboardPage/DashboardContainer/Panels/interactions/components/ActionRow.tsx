import type { ReactNode } from 'react';
import { ArrowRight } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';

import styles from './ActionList.module.scss';

interface ActionRowProps {
	label: ReactNode;
	icon?: ReactNode;
	/** Shows an arrow on hover: the row opens a stack instead of running. */
	opensStack?: boolean;
	loading?: boolean;
	disabled?: boolean;
	/** Why the row is disabled, as a tooltip. */
	disabledReason?: string;
	onClick: () => void;
	testId?: string;
}

/** One line of the action list: an icon, a label, and an arrow when it leads somewhere. */
export default function ActionRow({
	label,
	icon,
	opensStack = false,
	loading = false,
	disabled = false,
	disabledReason,
	onClick,
	testId,
}: ActionRowProps): JSX.Element {
	return (
		<div className={styles.row}>
			<Button
				variant="ghost"
				color="secondary"
				size="md"
				width="100%"
				prefix={
					icon ? (
						<span className={styles.rowIcon} aria-hidden="true">
							{icon}
						</span>
					) : undefined
				}
				suffix={
					opensStack ? (
						<ArrowRight className={styles.rowArrow} aria-hidden="true" />
					) : undefined
				}
				loading={loading}
				disabled={disabled}
				disabledTooltip={disabledReason}
				onClick={onClick}
				testId={testId}
			>
				{label}
			</Button>
		</div>
	);
}
