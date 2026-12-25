import { Dispatch, SetStateAction, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Drawer } from '@signozhq/ui/drawer';
import { Form, Select } from 'antd';
import { invalidateListAccounts } from 'api/generated/services/cloudintegration';
import { INTEGRATION_TYPES } from 'container/Integrations/constants';
import { CloudAccount } from 'container/Integrations/types';
import { buildCloudIntegrationUpdatePermission } from 'lib/authz/hooks/useAuthZ/permissions/cloud-integration.permissions';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { Save } from '@signozhq/icons';

import { useAccountSettingsModal } from '../../../../../hooks/integration/azure/useAccountSettingsModal';
import RemoveIntegrationAccount from '../../RemoveAccount/RemoveIntegrationAccount';

import '../../AmazonWebServices/EditAccount/AccountSettingsModal.style.scss';

interface AccountSettingsModalProps {
	onClose: () => void;
	account: CloudAccount;
	setActiveAccount: Dispatch<SetStateAction<CloudAccount | null>>;
}

function AccountSettingsModal({
	onClose,
	account,
	setActiveAccount,
}: AccountSettingsModalProps): JSX.Element {
	const {
		form,
		isLoading,
		resourceGroups,
		isSaveDisabled,
		setResourceGroups,
		handleSubmit,
		handleClose,
	} = useAccountSettingsModal({ onClose, account, setActiveAccount });

	const queryClient = useQueryClient();

	// `account.config` is the shared per-provider union (Azure | AWS | GCP).
	// Narrow to Azure by `resource_groups` (Azure-only) rather than
	// `deployment_region`, which GCP also has — so it no longer identifies
	// Azure uniquely.
	const azureConfig = useMemo(
		() => ('resource_groups' in account.config ? account.config : null),
		[account.config],
	);

	return (
		<Drawer
			type="task"
			stack="overlay"
			open
			onClose={handleClose}
			title="Account Settings"
			width="wide"
			footerPrefix={
				<RemoveIntegrationAccount
					accountId={account?.id}
					onRemoveIntegrationAccountSuccess={(): void => {
						void invalidateListAccounts(queryClient, {
							cloudProvider: INTEGRATION_TYPES.AZURE,
						});
						setActiveAccount(null);
						handleClose();
					}}
					cloudProvider={INTEGRATION_TYPES.AZURE}
				/>
			}
			footerSuffix={
				<AuthZButton
					checks={[buildCloudIntegrationUpdatePermission(account.id)]}
					disabledTooltip={
						isSaveDisabled ? 'Change the resource groups first' : undefined
					}
					size="md"
					variant="solid"
					color="secondary"
					onClick={handleSubmit}
					loading={isLoading}
					prefix={<Save size={14} />}
					testId="azure-update-account-btn"
				>
					Update Changes
				</AuthZButton>
			}
		>
			<Form
				form={form}
				layout="vertical"
				initialValues={{
					resourceGroups: azureConfig?.resource_groups || [],
				}}
			>
				<div className="account-settings-modal__body">
					<div className="account-settings-modal__body-account-info">
						<div className="account-settings-modal__body-account-info-connected-account-details">
							<div className="account-settings-modal__body-account-info-connected-account-details-title">
								Connected Account details
							</div>
							<div className="account-settings-modal__body-account-info-connected-account-details-account-id">
								Azure Subscription:{' '}
								<span className="account-settings-modal__body-account-info-connected-account-details-account-id-account-id">
									{account?.providerAccountId}
								</span>
							</div>
						</div>
					</div>

					{azureConfig?.deployment_region && (
						<div className="account-settings-modal__body-region-selector">
							<div className="account-settings-modal__body-region-selector-title">
								Deployment region
							</div>
							<div className="account-settings-modal__body-region-selector-description">
								{azureConfig.deployment_region}
							</div>
						</div>
					)}

					<div className="account-settings-modal__body-region-selector">
						<div className="account-settings-modal__body-region-selector-title">
							Resource groups
						</div>
						<div className="account-settings-modal__body-region-selector-description">
							Update the resource groups that should be monitored.
						</div>

						<Form.Item
							name="resourceGroups"
							rules={[
								{
									required: true,
									type: 'array',
									min: 1,
									message: 'Please add at least one resource group',
								},
							]}
						>
							<Select
								mode="tags"
								data-testid="azure-edit-resource-groups-select"
								value={resourceGroups}
								onChange={(values): void => {
									setResourceGroups(values);
									form.setFieldValue('resourceGroups', values);
								}}
							/>
						</Form.Item>
					</div>
				</div>
			</Form>
		</Drawer>
	);
}

export default AccountSettingsModal;
