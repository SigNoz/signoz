import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useDeleteIngestionLimit } from 'api/generated/services/gateway';
import type {
	GatewaytypesIngestionKeyDTO,
	GatewaytypesLimitDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useNotifications } from 'hooks/useNotifications';
import {
	buildIngestionKeyDetachPermission,
	buildIngestionLimitDeletePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/ingestion.permissions';

import type { KeyDialogProps } from '../types';
import { showErrorNotification } from '../utils';
import DeleteDialog from './DeleteDialog';

interface DeleteLimitDialogProps extends KeyDialogProps {
	apiKey?: GatewaytypesIngestionKeyDTO;
	limit?: GatewaytypesLimitDTO;
}

function DeleteLimitDialog({
	open,
	apiKey,
	limit,
	onClose,
	refetchKeys,
}: DeleteLimitDialogProps): JSX.Element {
	const { t } = useTranslation(['ingestionKeys']);
	const { notifications } = useNotifications();
	const { mutate: deleteLimit, isPending } = useDeleteIngestionLimit();
	const keyId = apiKey?.id;
	const limitId = limit?.id;

	const handleDelete = useCallback((): void => {
		if (!limitId) {
			return;
		}
		deleteLimit(
			{ pathParams: { limitId } },
			{
				onSuccess: () => {
					notifications.success({ message: 'Limit deleted successfully' });
					onClose();
					void refetchKeys();
				},
				onError: (error) => showErrorNotification(notifications, error),
			},
		);
	}, [deleteLimit, limitId, notifications, onClose, refetchKeys]);

	return (
		<DeleteDialog
			title="Delete Limit"
			open={open}
			onClose={onClose}
			onConfirm={handleDelete}
			isDeleting={isPending}
			confirmTestId="ingestion-limit-delete-btn"
			checks={
				open && limitId && keyId
					? [
							buildIngestionLimitDeletePermission(limitId),
							buildIngestionKeyDetachPermission(keyId),
						]
					: []
			}
		>
			{t('delete_limit_confirm_message', {
				limit_name: limit?.signal,
				keyName: apiKey?.name,
			})}
		</DeleteDialog>
	);
}

export default DeleteLimitDialog;
