import { Trash2, X } from '@signozhq/icons';
import { AlertDialog } from '@signozhq/ui/alert-dialog';

interface DeleteTemplateDialogProps {
	name: string;
	onConfirm: () => Promise<void>;
	onCancel: () => void;
}

function DeleteTemplateDialog({
	name,
	onConfirm,
	onCancel,
}: DeleteTemplateDialogProps): JSX.Element {
	return (
		<AlertDialog
			open
			title={`Delete "${name}"?`}
			titleIcon={<Trash2 size={16} />}
			color="danger"
			confirmText="Delete template"
			confirmIcon={<Trash2 size={12} />}
			cancelIcon={<X size={12} />}
			onConfirm={onConfirm}
			onCancel={onCancel}
			testId="delete-template-dialog"
		>
			Rules that started from this template keep their message. This can&apos;t be
			undone.
		</AlertDialog>
	);
}

export default DeleteTemplateDialog;
