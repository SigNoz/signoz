import type { ReactNode } from 'react';
import { ArrowRight, Loader } from '@signozhq/icons';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';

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
	const row = (
		<button
			type="button"
			className={styles.row}
			disabled={disabled || loading}
			onClick={onClick}
			data-testid={testId}
		>
			<span className={styles.rowStart}>
				{(icon || loading) && (
					<span className={styles.rowIcon} aria-hidden="true">
						{loading ? <Loader className="animate-spin" size={16} /> : icon}
					</span>
				)}
				<Typography
					variant="label"
					size="base"
					weight="medium"
					color="inherit"
					as="span"
					display="block"
					textOverflow="ellipsis"
				>
					{label}
				</Typography>
			</span>
			{opensStack && (
				<ArrowRight size={14} className={styles.rowArrow} aria-hidden="true" />
			)}
		</button>
	);
	// A disabled button swallows pointer events, so the tooltip sits on a wrapper.
	return disabledReason ? (
		<Tooltip title={disabledReason} side="right">
			<div>{row}</div>
		</Tooltip>
	) : (
		row
	);
}
