import type { ReactNode } from 'react';
import { Trash2, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import type { BrandedPermission } from 'lib/authz/hooks/useAuthZ/types';

interface DeleteDialogProps {
	title: string;
	open: boolean;
	onClose: () => void;
	onConfirm: () => void;
	isDeleting: boolean;
	checks: BrandedPermission[];
	confirmTestId: string;
	children: ReactNode;
}

/** `AlertDialog` cannot gate its confirm button on a permission. */
function DeleteDialog({
	title,
	open,
	onClose,
	onConfirm,
	isDeleting,
	checks,
	confirmTestId,
	children,
}: DeleteDialogProps): JSX.Element {
	return (
		<Dialog
			title={title}
			open={open}
			onClose={onClose}
			width="narrow"
			footerSuffix={
				<>
					<Button
						size="md"
						variant="ghost"
						color="secondary"
						prefix={<X size={16} />}
						onClick={onClose}
					>
						Cancel
					</Button>
					<AuthZButton
						size="md"
						variant="solid"
						color="danger"
						prefix={<Trash2 size={16} />}
						loading={isDeleting}
						onClick={onConfirm}
						testId={confirmTestId}
						checks={checks}
					>
						{title}
					</AuthZButton>
				</>
			}
		>
			{children}
		</Dialog>
	);
}

export default DeleteDialog;
