import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Check, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Field } from '@signozhq/ui/field';
import { InputField } from '@signozhq/ui/input';
import { useCreateIngestionKey } from 'api/generated/services/gateway';
import Badges from 'components/Badges/Badges';
import dayjs from 'dayjs';
import { useNotifications } from 'hooks/useNotifications';

import type { KeyDialogProps, KeyFormValues } from '../types';
import { showErrorNotification, validateKeyName } from '../utils';
import ExpirationField from './ExpirationField';

const DEFAULT_VALUES: KeyFormValues = { name: '', expiresAt: null };

const VALID_NAME = /^[a-zA-Z0-9_-]*$/;

const validateNewKeyName = (name: string): string | true => {
	if (VALID_NAME.test(name)) {
		return validateKeyName(name);
	}
	const lengthError = validateKeyName(name);
	const patternError =
		'Ingestion key name should only contain letters, numbers, underscores, and hyphens.';
	return lengthError === true ? patternError : `${lengthError}. ${patternError}`;
};

function CreateKeyDialog({
	open,
	onClose,
	refetchKeys,
}: KeyDialogProps): JSX.Element {
	const { notifications } = useNotifications();
	const [tags, setTags] = useState<string[]>([]);
	const form = useForm<KeyFormValues>({
		defaultValues: DEFAULT_VALUES,
		mode: 'onBlur',
		reValidateMode: 'onBlur',
	});
	const {
		register,
		handleSubmit,
		reset,
		formState: { errors },
	} = form;

	useEffect(() => {
		if (open) {
			reset();
			setTags([]);
		}
	}, [open, reset]);

	const { mutate: createKey, isPending } = useCreateIngestionKey();

	const handleCreate = handleSubmit(({ name, expiresAt }) => {
		createKey(
			{
				data: {
					name,
					tags,
					expires_at: dayjs(expiresAt).endOf('day').toISOString(),
				},
			},
			{
				onSuccess: () => {
					notifications.success({
						message: 'Ingestion key created successfully',
					});
					onClose();
					void refetchKeys();
				},
				onError: (error) => showErrorNotification(notifications, error),
			},
		);
	});

	return (
		<Dialog
			title="Create new ingestion key"
			open={open}
			onClose={onClose}
			testId="create-ingestion-key-dialog"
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
					<Button
						size="md"
						color="primary"
						variant="solid"
						testId="create-new-key"
						prefix={<Check size={14} />}
						loading={isPending}
						onClick={handleCreate}
					>
						Create new Ingestion key
					</Button>
				</>
			}
		>
			<div className="ingestion-key-form">
				<InputField
					label="Name"
					required
					autoComplete="off"
					placeholder="Enter Ingestion Key name"
					error={errors.name?.message}
					testId="ingestion-key-name"
					{...register('name', { validate: validateNewKeyName })}
				/>
				<ExpirationField form={form} />
				<Field.Group label="Tags">
					<Badges tags={tags} setTags={setTags} />
				</Field.Group>
			</div>
		</Dialog>
	);
}

export default CreateKeyDialog;
