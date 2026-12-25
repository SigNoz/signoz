import {
	Dispatch,
	SetStateAction,
	useCallback,
	useEffect,
	useMemo,
} from 'react';
import { useForm, UseFormReturn } from 'react-hook-form';
import { toast } from '@signozhq/ui/toast';
import { useUpdateAccount } from 'api/generated/services/cloudintegration';
import { INTEGRATION_TYPES } from 'container/Integrations/constants';
import { CloudAccount } from 'container/Integrations/types';
import { isEqual } from 'lodash-es';

import logEvent from '../../../api/common/logEvent';

export interface GcpAccountSettingsFormValues {
	projectIds: string[];
}

interface UseAccountSettingsDrawerProps {
	onClose: () => void;
	account: CloudAccount;
	setActiveAccount: Dispatch<SetStateAction<CloudAccount | null>>;
}

interface UseAccountSettingsDrawer {
	form: UseFormReturn<GcpAccountSettingsFormValues>;
	isLoading: boolean;
	isSaveDisabled: boolean;
	handleSubmit: () => Promise<void>;
	handleClose: () => void;
}

export function useAccountSettingsDrawer({
	onClose,
	account,
	setActiveAccount,
}: UseAccountSettingsDrawerProps): UseAccountSettingsDrawer {
	const { mutate: updateAccount, isPending: isLoading } = useUpdateAccount();
	const accountConfig = useMemo(
		() => ('project_ids' in account.config ? account.config : null),
		[account.config],
	);
	const form = useForm<GcpAccountSettingsFormValues>({
		mode: 'onChange',
		defaultValues: { projectIds: accountConfig?.project_ids || [] },
	});
	const { handleSubmit: submitForm, reset } = form;
	const projectIds = form.watch('projectIds');

	useEffect(() => {
		if (!accountConfig) {
			return;
		}

		reset({ projectIds: accountConfig.project_ids });
	}, [accountConfig, reset]);

	const handleSubmit = useCallback(async (): Promise<void> => {
		await submitForm((values) => {
			if (!accountConfig) {
				return;
			}

			updateAccount(
				{
					pathParams: {
						cloudProvider: INTEGRATION_TYPES.GCP,
						id: account?.id || '',
					},
					data: {
						config: {
							gcp: {
								// Deployment region & project ID are immutable in the UI, but the
								// Updatable GCP DTO requires all three fields to be sent.
								deploymentRegion: accountConfig.deployment_region,
								deploymentProjectId: accountConfig.deployment_project_id,
								projectIds: values.projectIds,
							},
						},
					},
				},
				{
					onSuccess: () => {
						const nextConfig = {
							...accountConfig,
							project_ids: values.projectIds,
						};

						setActiveAccount({
							...account,
							config: nextConfig,
						});
						onClose();

						toast.success('Account settings updated successfully', {
							position: 'bottom-right',
						});

						void logEvent('GCP Integration: Account settings updated', {
							cloudAccountId: account.cloud_account_id,
							deploymentRegion: nextConfig.deployment_region,
							projectIds: nextConfig.project_ids,
						});
					},
					onError: (error) => {
						toast.danger('Failed to update account settings', {
							action: { label: 'Dismiss' },
							description: error?.message,
							position: 'bottom-right',
						});
					},
				},
			);
		})();
	}, [
		submitForm,
		updateAccount,
		account,
		accountConfig,
		setActiveAccount,
		onClose,
	]);

	const isSaveDisabled = useMemo(() => {
		if (!accountConfig) {
			return true;
		}

		return isEqual([...projectIds].sort(), [...accountConfig.project_ids].sort());
	}, [accountConfig, projectIds]);

	const handleClose = useCallback(() => {
		onClose();
	}, [onClose]);

	return {
		form,
		isLoading,
		isSaveDisabled,
		handleSubmit,
		handleClose,
	};
}
