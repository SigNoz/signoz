import { Trash2, X } from '@signozhq/icons';
import { AlertDialog } from '@signozhq/ui/alert-dialog';

interface DiscardTemplateDialogProps {
	onConfirm: () => void;
	onCancel: () => void;
}

function DiscardTemplateDialog({
	onConfirm,
	onCancel,
}: DiscardTemplateDialogProps): JSX.Element {
	return (
		<AlertDialog
			open
			title="Discard your changes?"
			titleIcon={<Trash2 size={16} />}
			color="danger"
			confirmText="Discard changes"
			confirmIcon={<Trash2 size={12} />}
			cancelText="Keep editing"
			cancelIcon={<X size={12} />}
			onConfirm={onConfirm}
			onCancel={onCancel}
			testId="discard-template-dialog"
		>
			This form has unsaved changes. If you leave now, they are gone.
		</AlertDialog>
	);
}

export default DiscardTemplateDialog;
