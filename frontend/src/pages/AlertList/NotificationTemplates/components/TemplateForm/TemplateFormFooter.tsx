import { useState } from 'react';
import { X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import DiscardChangesDialog from 'components/DiscardChangesDialog/DiscardChangesDialog';
import AuthZTooltip from 'lib/authz/components/AuthZTooltip/AuthZTooltip';
import type { BrandedPermission } from 'lib/authz/hooks/useAuthZ/types';

import styles from './TemplateForm.module.scss';

interface TemplateFormFooterProps {
	isDirty: boolean;
	isSaving: boolean;
	/** False when nothing on the template can change, so Save is left out. */
	canSave: boolean;
	saveChecks: BrandedPermission[];
	onDone: () => void;
}

function TemplateFormFooter({
	isDirty,
	isSaving,
	canSave,
	saveChecks,
	onDone,
}: TemplateFormFooterProps): JSX.Element {
	const [isDiscardOpen, setIsDiscardOpen] = useState(false);

	const onDiscard = (): void => {
		if (isDirty) {
			setIsDiscardOpen(true);
			return;
		}
		onDone();
	};

	return (
		<div className={styles.actions}>
			<Button
				variant="outlined"
				color="secondary"
				size="md"
				prefix={<X size={14} />}
				onClick={onDiscard}
				testId="template-discard"
			>
				Discard
			</Button>
			{canSave && (
				<AuthZTooltip checks={saveChecks}>
					<Button
						type="submit"
						variant="solid"
						color="primary"
						size="md"
						loading={isSaving}
						disabled={!isDirty}
						disabledTooltip="Nothing has changed yet."
						testId="template-save"
					>
						Save
					</Button>
				</AuthZTooltip>
			)}
			<DiscardChangesDialog
				open={isDiscardOpen}
				onConfirm={onDone}
				onCancel={(): void => setIsDiscardOpen(false)}
			>
				This form has unsaved changes. If you leave now, they are gone.
			</DiscardChangesDialog>
		</div>
	);
}

export default TemplateFormFooter;
