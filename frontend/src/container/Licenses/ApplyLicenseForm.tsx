import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Input } from '@signozhq/ui/input';
import { Button } from '@signozhq/ui/button';
import { Form } from '@signozhq/ui/form';
import { activateLicense } from 'api/generated/services/licenses';
import { useNotifications } from 'hooks/useNotifications';
import { toAPIError } from 'utils/errorUtils';
import { requireErrorMessage } from 'utils/form/requireErrorMessage';

import styles from './ApplyLicenseForm.module.scss';

function ApplyLicenseForm({
	licenseRefetch,
}: ApplyLicenseFormProps): JSX.Element {
	const { t } = useTranslation(['licenses']);
	const [isLoading, setIsLoading] = useState(false);
	const {
		register,
		handleSubmit,
		watch,
		formState: { errors },
	} = useForm<FormValues>({ defaultValues: { key: '' }, mode: 'onChange' });

	const { notifications } = useNotifications();
	const key = watch('key');

	const isDisabled = isLoading || !key;

	const onSubmit = handleSubmit(async (params): Promise<void> => {
		setIsLoading(true);
		try {
			await activateLicense({
				key: params.key,
			});
			licenseRefetch();
			notifications.success({
				message: 'Success',
				description: t('license_applied'),
			});
		} catch (e) {
			const apiError = toAPIError(e as Parameters<typeof toAPIError>[0]);
			notifications.error({
				message: apiError.getErrorCode(),
				description: apiError.getErrorMessage(),
			});
		}
		setIsLoading(false);
	});

	return (
		<div className={styles.container}>
			<Form layout="inline" onSubmit={onSubmit} autoComplete="off">
				<div className={styles.field}>
					<Input
						placeholder={t('placeholder_license_key')}
						aria-label={t('placeholder_license_key')}
						status={errors.key ? 'danger' : undefined}
						{...register('key', {
							required: requireErrorMessage('License Key'),
						})}
					/>
					{errors.key && (
						<p className={styles.error} role="alert">
							{errors.key.message}
						</p>
					)}
				</div>
				<Button
					variant="solid"
					color="primary"
					size="md"
					loading={isLoading}
					disabled={isDisabled}
					disabledTooltip={undefined}
					type="submit"
				>
					{t('button_apply')}
				</Button>
			</Form>
			{key && <div className={styles.keyPreview}>{key}</div>}
		</div>
	);
}

interface ApplyLicenseFormProps {
	licenseRefetch: () => void;
}

interface FormValues {
	key: string;
}

export default ApplyLicenseForm;
