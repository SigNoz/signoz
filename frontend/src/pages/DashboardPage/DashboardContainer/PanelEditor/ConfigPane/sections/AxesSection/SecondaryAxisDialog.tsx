import type { ReactNode } from 'react';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';

interface SecondaryAxisDialogProps {
	open: boolean;
	/** Position of the axis in `axes.secondary`, for the headings and test ids. */
	index: number;
	isNew: boolean;
	/** The axis fields; their edits stream into the spec so the preview follows. */
	children: ReactNode;
	onSave: () => void;
	onDiscard: () => void;
}

/** Modal editor for one secondary axis; Cancel restores the axis as it was opened. */
function SecondaryAxisDialog({
	open,
	index,
	isNew,
	children,
	onSave,
	onDiscard,
}: SecondaryAxisDialogProps): JSX.Element {
	return (
		<Dialog
			open={open}
			onClose={onDiscard}
			title={`${isNew ? 'New' : 'Edit'} secondary axis`}
			width="wide"
			testId="secondary-axis-dialog"
			footerSuffix={
				<>
					<Button
						size="md"
						type="button"
						variant="outlined"
						color="secondary"
						testId={`secondary-axis-discard-${index}`}
						onClick={onDiscard}
					>
						Cancel
					</Button>
					<Button
						size="md"
						type="button"
						variant="solid"
						color="primary"
						testId={`secondary-axis-save-${index}`}
						onClick={onSave}
					>
						Save
					</Button>
				</>
			}
		>
			{children}
		</Dialog>
	);
}

export default SecondaryAxisDialog;
