import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useDeleteIngestionKey } from 'api/generated/services/gateway';
import type { GatewaytypesIngestionKeyDTO } from 'api/generated/services/sigNoz.schemas';
import { useNotifications } from 'hooks/useNotifications';
import { buildIngestionKeyDeletePermission } from 'lib/authz/hooks/useAuthZ/permissions/ingestion.permissions';

import type { KeyDialogProps } from '../types';
import { showErrorNotification } from '../utils';
import DeleteDialog from './DeleteDialog';

interface DeleteKeyDialogProps extends KeyDialogProps {
	apiKey?: GatewaytypesIngestionKeyDTO;
	clearSearch: () => void;
}

function DeleteKeyDialog({
	open,
	apiKey,
	onClose,
	refetchKeys,
	clearSearch,
}: DeleteKeyDialogProps): JSX.Element {
	const { t } = useTranslation(['ingestionKeys']);
	const { notifications } = useNotifications();
	const { mutate: deleteKey, isPending } = useDeleteIngestionKey();
	const keyId = apiKey?.id;

	const handleDelete = useCallback((): void => {
		clearSearch();
		if (!keyId) {
			return;
		}
		deleteKey(
			{ pathParams: { keyId } },
			{
				onSuccess: () => {
					notifications.success({
						message: 'Ingestion key deleted successfully',
					});
					void refetchKeys();
					onClose();
				},
				onError: (error) => showErrorNotification(notifications, error),
			},
		);
	}, [clearSearch, deleteKey, keyId, notifications, onClose, refetchKeys]);

	return (
		<DeleteDialog
			title="Delete Ingestion Key"
			open={open}
			onClose={onClose}
			onConfirm={handleDelete}
			isDeleting={isPending}
			confirmTestId="ingestion-key-delete-btn"
			checks={open && keyId ? [buildIngestionKeyDeletePermission(keyId)] : []}
		>
			{t('delete_confirm_message', { keyName: apiKey?.name })}
		</DeleteDialog>
	);
}

export default DeleteKeyDialog;
