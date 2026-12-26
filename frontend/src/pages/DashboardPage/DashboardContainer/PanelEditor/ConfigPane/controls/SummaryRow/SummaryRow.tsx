import type { ReactNode } from 'react';
import { Pencil, Trash2 } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';

import styles from './SummaryRow.module.scss';

interface SummaryRowProps {
	index: number;
	testIdPrefix: string;
	/** What the row is, in the button labels. */
	itemName: string;
	marker: ReactNode;
	title: ReactNode;
	subtitle?: ReactNode;
	onEdit: () => void;
	/** Unset for a row that can't be removed. */
	onRemove?: () => void;
}

/** One saved list entry (a threshold, a Y axis) in a line, with its Edit and Remove buttons. */
function SummaryRow({
	index,
	testIdPrefix,
	itemName,
	marker,
	title,
	subtitle,
	onEdit,
	onRemove,
}: SummaryRowProps): JSX.Element {
	return (
		<div className={styles.row} data-testid={`${testIdPrefix}-view-${index}`}>
			{marker}
			<div className={styles.text}>
				<Typography
					variant="code"
					size="base"
					weight="regular"
					color="main"
					as="span"
					display="block"
					textOverflow="ellipsis"
				>
					{title}
				</Typography>
				{subtitle && (
					<Typography
						variant="paragraph"
						size="small"
						weight="regular"
						color="secondary"
						as="span"
						display="block"
						textOverflow="ellipsis"
					>
						{subtitle}
					</Typography>
				)}
			</div>
			<Button
				type="button"
				variant="ghost"
				color="secondary"
				size="sm"
				icon
				aria-label={`Edit ${itemName} ${index + 1}`}
				testId={`${testIdPrefix}-edit-${index}`}
				onClick={onEdit}
			>
				<Pencil size={14} />
			</Button>
			{onRemove && (
				<Button
					type="button"
					variant="solid"
					color="danger"
					size="sm"
					icon
					aria-label={`Remove ${itemName} ${index + 1}`}
					testId={`${testIdPrefix}-remove-${index}`}
					onClick={onRemove}
				>
					<Trash2 size={14} />
				</Button>
			)}
		</div>
	);
}

export default SummaryRow;
