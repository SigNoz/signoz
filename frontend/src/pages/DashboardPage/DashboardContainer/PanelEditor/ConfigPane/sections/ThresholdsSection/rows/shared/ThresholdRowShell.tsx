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
	isNew?: boolean;
	title: ReactNode;
	subtitle?: ReactNode;
	children: ReactNode;
	onEdit: () => void;
	onSave: () => void;
	onDiscard: () => void;
	onRemove: () => void;
}

/**
 * Shared chrome for a list row's V1-style view/edit modes: the view summary with
 * Edit/Delete, and the edit form's Discard/Save actions. Each variant supplies its own
 * `summary` and field `children`; everything else (layout, buttons, testIds) is shared.
 */
function ThresholdRowShell({
	index,
	testIdPrefix,
	marker,
	isEditing,
	isNew = false,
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
				noun="threshold"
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
