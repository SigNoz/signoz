import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Check, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Field } from '@signozhq/ui/field';
import { InputField } from '@signozhq/ui/input';
import { useUpdateIngestionKey } from 'api/generated/services/gateway';
import type { GatewaytypesIngestionKeyDTO } from 'api/generated/services/sigNoz.schemas';
import Badges from 'components/Badges/Badges';
import dayjs from 'dayjs';
import { useNotifications } from 'hooks/useNotifications';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { buildIngestionKeyUpdatePermission } from 'lib/authz/hooks/useAuthZ/permissions/ingestion.permissions';

import type { KeyDialogProps, KeyFormValues } from '../types';
import { showErrorNotification, validateKeyName } from '../utils';
import ExpirationField from './ExpirationField';

interface EditKeyDialogProps extends KeyDialogProps {
	apiKey?: GatewaytypesIngestionKeyDTO;
}

function EditKeyDialog({
	open,
	apiKey,
	onClose,
	refetchKeys,
}: EditKeyDialogProps): JSX.Element {
	const { notifications } = useNotifications();
	const [tags, setTags] = useState<string[]>([]);
	const form = useForm<KeyFormValues>({
		defaultValues: { name: '', expiresAt: null },
		reValidateMode: 'onBlur',
	});
	const {
		handleSubmit,
		register,
		reset,
		watch,
		formState: { errors },
	} = form;
	register('name', { validate: validateKeyName });

	useEffect(() => {
		if (open && apiKey) {
			reset({ name: apiKey.name ?? '', expiresAt: dayjs(apiKey.expires_at) });
			setTags(apiKey.tags ?? []);
		}
	}, [apiKey, open, reset]);

	const { mutate: updateKey, isLoading } = useUpdateIngestionKey();

	const handleUpdate = handleSubmit(({ name, expiresAt }) => {
		if (!apiKey?.id) {
			return;
		}
		updateKey(
			{
				pathParams: { keyId: apiKey.id },
				data: {
					name,
					tags,
					expires_at: dayjs(expiresAt).endOf('day').toISOString(),
				},
			},
			{
				onSuccess: () => {
					notifications.success({
						message: 'Ingestion key updated successfully',
					});
					void refetchKeys();
					onClose();
				},
				onError: (error) => showErrorNotification(notifications, error),
			},
		);
	});

	return (
		<Dialog
			title="Edit Ingestion Key"
			open={open}
			onClose={onClose}
			testId="edit-ingestion-key-dialog"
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
						color="primary"
						variant="solid"
						prefix={<Check size={14} />}
						loading={isLoading}
						onClick={handleUpdate}
						testId="ingestion-key-update-btn"
						checks={
							open && apiKey?.id ? [buildIngestionKeyUpdatePermission(apiKey.id)] : []
						}
					>
						Update Ingestion Key
					</AuthZButton>
				</>
			}
		>
			<div className="ingestion-key-form">
				<InputField
					label="Name"
					required
					placeholder="Enter Ingestion Key name"
					disabled
					disabledTooltip={undefined}
					value={watch('name')}
					error={errors.name?.message}
					testId="ingestion-key-name"
				/>
				<Field.Group label="Tags">
					<Badges tags={tags} setTags={setTags} />
				</Field.Group>
				<ExpirationField form={form} />
			</div>
		</Dialog>
	);
}

export default EditKeyDialog;
