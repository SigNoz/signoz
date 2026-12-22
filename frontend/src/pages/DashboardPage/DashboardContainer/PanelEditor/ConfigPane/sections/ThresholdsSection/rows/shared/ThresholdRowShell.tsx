import type { ReactNode } from 'react';
import { Pencil, Trash2 } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';

import styles from '../../ThresholdsSection.module.scss';

interface ThresholdRowShellProps {
	index: number;
	/** testId prefix per variant: `threshold` | `comparison-threshold` | `table-threshold`. */
	testIdPrefix: string;
	/** What a row is, in the headings and button labels. */
	noun?: string;
	marker: ReactNode;
	isEditing: boolean;
	isNew?: boolean;
	title: ReactNode;
	subtitle?: ReactNode;
	/** Edit-mode fields; a row that edits elsewhere (the axis pane) has none. */
	children?: ReactNode;
	onEdit: () => void;
	onSave?: () => void;
	onDiscard?: () => void;
	/** Unset for a row that can't be removed (the primary axis). */
	onRemove?: () => void;
}

/**
 * Shared chrome for a list row's V1-style view/edit modes: the view summary with
 * Edit/Delete, and the edit form's Discard/Save actions. Each variant supplies its own
 * `summary` and field `children`; everything else (layout, buttons, testIds) is shared.
 * Y axes reuse it with their own `noun`.
 */
function ThresholdRowShell({
	index,
	testIdPrefix,
	noun = 'threshold',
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
			<div
				className={styles.viewRow}
				data-testid={`${testIdPrefix}-view-${index}`}
			>
				{marker}
				<div className={styles.viewText}>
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
					aria-label={`Edit ${noun} ${index + 1}`}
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
						aria-label={`Remove ${noun} ${index + 1}`}
						testId={`${testIdPrefix}-remove-${index}`}
						onClick={onRemove}
					>
						<Trash2 size={14} />
					</Button>
				)}
			</div>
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
				{`${isNew ? 'New' : 'Edit'} ${noun}`}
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
