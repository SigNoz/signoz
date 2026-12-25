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

export interface AzureAccountSettingsFormValues {
	resourceGroups: string[];
}

interface UseAccountSettingsModalProps {
	onClose: () => void;
	account: CloudAccount;
	setActiveAccount: Dispatch<SetStateAction<CloudAccount | null>>;
}

interface UseAccountSettingsModal {
	form: UseFormReturn<AzureAccountSettingsFormValues>;
	isLoading: boolean;
	isSaveDisabled: boolean;
	handleSubmit: () => Promise<void>;
	handleClose: () => void;
}

export function useAccountSettingsModal({
	onClose,
	account,
	setActiveAccount,
}: UseAccountSettingsModalProps): UseAccountSettingsModal {
	const { mutate: updateAccount, isPending: isLoading } = useUpdateAccount();
	// `account.config` is the shared per-provider union (Azure | AWS | GCP).
	// Narrow to Azure by `resource_groups` (Azure-only) rather than
	// `deployment_region`, which GCP also has — so it no longer identifies
	// Azure uniquely.
	const accountConfig = useMemo(
		() => ('resource_groups' in account.config ? account.config : null),
		[account.config],
	);
	const form = useForm<AzureAccountSettingsFormValues>({
		mode: 'onChange',
		defaultValues: { resourceGroups: accountConfig?.resource_groups || [] },
	});
	const { handleSubmit: submitForm, reset } = form;
	const resourceGroups = form.watch('resourceGroups');

	useEffect(() => {
		if (!accountConfig) {
			return;
		}

		reset({ resourceGroups: accountConfig.resource_groups });
	}, [accountConfig, reset]);

	const handleSubmit = useCallback(async (): Promise<void> => {
		await submitForm((values) => {
			updateAccount(
				{
					pathParams: {
						cloudProvider: INTEGRATION_TYPES.AZURE,
						id: account?.id || '',
					},
					data: {
						config: {
							azure: {
								resourceGroups: values.resourceGroups,
							},
						},
					},
				},
				{
					onSuccess: () => {
						const nextConfig = {
							deployment_region: accountConfig?.deployment_region || '',
							resource_groups: values.resourceGroups,
						};

						setActiveAccount({
							...account,
							config: nextConfig,
						});
						onClose();

						toast.success('Account settings updated successfully', {
							position: 'bottom-right',
						});

						logEvent('Azure Integration: Account settings updated', {
							cloudAccountId: account.cloud_account_id,
							deploymentRegion: nextConfig.deployment_region,
							resourceGroups: nextConfig.resource_groups,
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
		accountConfig?.deployment_region,
		setActiveAccount,
		onClose,
	]);

	const isSaveDisabled = useMemo(() => {
		if (!accountConfig) {
			return true;
		}

		return isEqual(
			[...resourceGroups].sort(),
			[...accountConfig.resource_groups].sort(),
		);
	}, [accountConfig, resourceGroups]);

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
