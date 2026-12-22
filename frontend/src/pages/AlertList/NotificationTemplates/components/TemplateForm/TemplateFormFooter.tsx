import { X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import { useDeleteConfirm } from 'components/DeleteConfirmModal/useDeleteConfirm';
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
	const { contextHolder, confirmDelete } = useDeleteConfirm();

	const onDiscard = (): void => {
		if (!isDirty) {
			onDone();
			return;
		}
		confirmDelete({
			title: (
				<Typography
					variant="paragraph"
					size="medium"
					weight="bold"
					color="inherit"
					as="h5"
					marginY={4}
					textOverflow="wrap"
				>
					Discard your changes?
				</Typography>
			),
			content:
				'This form has unsaved changes. If you leave now, they are gone and the template stays as it is.',
			confirmText: 'Discard',
			onConfirm: onDone,
		});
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
			{contextHolder}
		</div>
	);
}

export default TemplateFormFooter;
