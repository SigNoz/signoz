import { Trash2, X } from '@signozhq/icons';
import { AlertDialog } from '@signozhq/ui/alert-dialog';

import { DeleteRoutingPolicyProps } from './types';

function DeleteRoutingPolicy({
	handleClose,
	handleDelete,
	routingPolicy,
}: DeleteRoutingPolicyProps): JSX.Element {
	return (
		<AlertDialog
			open
			title="Delete Routing Policy"
			color="danger"
			confirmText="Delete Routing Policy"
			confirmIcon={<Trash2 size={16} />}
			cancelIcon={<X size={16} />}
			onConfirm={handleDelete}
			onCancel={handleClose}
		>
			Are you sure you want to delete <strong>{routingPolicy?.name}</strong>{' '}
			routing policy? Deleting a routing policy is irreversible and cannot be
			undone.
		</AlertDialog>
	);
}

export default DeleteRoutingPolicy;
