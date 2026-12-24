import type { ReactNode } from 'react';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';

import SummaryRow from '../../../../controls/SummaryRow/SummaryRow';

import styles from '../../ThresholdsSection.module.scss';

interface ThresholdRowShellProps {
	index: number;
	/** testId prefix per variant: `threshold` | `comparison-threshold` | `table-threshold`. */
	testIdPrefix: string;
	marker: ReactNode;
	isEditing: boolean;
	isNew: boolean;
	title: ReactNode;
	subtitle?: ReactNode;
	children: ReactNode;
	onEdit: () => void;
	onSave: () => void;
	onDiscard: () => void;
	onRemove: () => void;
}

/**
 * Shared chrome for a threshold row's view/edit modes: the summary with Edit/Remove, and
 * the edit form's Cancel/Save actions. Each variant supplies its own `title`, `subtitle`
 * and field `children`.
 */
function ThresholdRowShell({
	index,
	testIdPrefix,
	marker,
	isEditing,
	isNew,
	title,
	subtitle,
	children,
	onEdit,
	onSave,
	onDiscard,
	onRemove,
}: ThresholdRowShellProps): JSX.Element {
	if (!isEditing) {
		return (
			<SummaryRow
				index={index}
				testIdPrefix={testIdPrefix}
				itemName="threshold"
				marker={marker}
				title={title}
				subtitle={subtitle}
				onEdit={onEdit}
				onRemove={onRemove}
			/>
		);
	}

	return (
		<div className={styles.editRow}>
			<Typography
				variant="paragraph"
				size="base"
				weight="medium"
				color="main"
				as="span"
				textOverflow="wrap"
			>
				{isNew ? 'New threshold' : 'Edit threshold'}
			</Typography>
			{children}

			<div className={styles.actions}>
				<Button
					size="md"
					type="button"
					variant="outlined"
					color="secondary"
					testId={`${testIdPrefix}-discard-${index}`}
					onClick={onDiscard}
				>
					Cancel
				</Button>
				<Button
					size="md"
					type="button"
					variant="solid"
					color="primary"
					testId={`${testIdPrefix}-save-${index}`}
					onClick={onSave}
				>
					Save
				</Button>
			</div>
		</div>
	);
}

export default ThresholdRowShell;
