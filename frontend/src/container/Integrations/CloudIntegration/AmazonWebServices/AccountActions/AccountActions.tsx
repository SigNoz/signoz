import { Dispatch, SetStateAction, useEffect, useMemo, useState } from 'react';
import { useAppNavigate } from 'lib/router/useAppNavigate';
import { Color } from '@signozhq/design-tokens';
import { Button } from '@signozhq/ui/button';
import { Select, SelectProps, Skeleton } from 'antd';
import logEvent from 'api/common/logEvent';
import { useListAccounts } from 'api/generated/services/cloudintegration';
import cx from 'classnames';
import { getAccountById } from 'container/Integrations/CloudIntegration/utils';
import {
	CloudAccount as IntegrationCloudAccount,
	IntegrationType,
} from 'container/Integrations/types';
import useUrlQuery from 'hooks/useUrlQuery';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { CloudIntegrationCreatePermission } from 'lib/authz/hooks/useAuthZ/permissions/cloud-integration.permissions';
import { ChevronDown, Dot, PencilLine, Plug, Plus } from '@signozhq/icons';

import AzureCloudAccountSetupModal from '../../AzureCloudServices/AddNewAccount/CloudAccountSetupModal';
import AzureAccountSettingsModal from '../../AzureCloudServices/EditAccount/AccountSettingsModal';
import GcpCloudAccountSetupDrawer from '../../GoogleCloudPlatform/AddNewAccount/CloudAccountSetupDrawer';
import GcpAccountSettingsDrawer from '../../GoogleCloudPlatform/EditAccount/AccountSettingsDrawer';
import {
	mapAccountDtoToAwsCloudAccount,
	mapAccountDtoToAzureCloudAccount,
	mapAccountDtoToGcpCloudAccount,
} from '../../mapCloudAccountFromDto';
import AwsCloudAccountSetupModal from '../AddNewAccount/CloudAccountSetupModal';
import AwsAccountSettingsModal from '../EditAccount/AccountSettingsModal';
import { CloudAccount as AwsCloudAccount } from '../types';

import './AccountActions.style.scss';

function AccountActionsRenderer({
	type,
	accounts,
	isLoading,
	activeAccount,
	selectOptions,
	onAccountChange,
	onIntegrationModalOpen,
	onAccountSettingsModalOpen,
}: {
	type: IntegrationType;
	accounts: IntegrationCloudAccount[] | undefined;
	isLoading: boolean;
	activeAccount: IntegrationCloudAccount | null;
	selectOptions: SelectProps['options'];
	onAccountChange: (value: string) => void;
	onIntegrationModalOpen: () => void;
	onAccountSettingsModalOpen: () => void;
}): JSX.Element {
	if (isLoading) {
		return (
			<div className="hero-section__actions-with-account">
				<Skeleton.Input active block className="hero-section__input-skeleton" />
			</div>
		);
	}

	if (accounts?.length) {
		return (
			<div className="hero-section__actions-with-account">
				<div className="hero-section__actions-with-account-selector-container">
					<div className="selected-cloud-integration-account-status">
						<Dot size={24} color={Color.BG_FOREST_500} />
					</div>

					<div className="account-selector-label">Account:</div>

					<span className="account-selector">
						<Select
							data-testid="cloud-account-selector"
							aria-label="Cloud account"
							value={activeAccount?.providerAccountId}
							options={selectOptions}
							rootClassName={cx('cloud-account-selector', {
								[type.toLowerCase()]: type,
							})}
							popupMatchSelectWidth={false}
							placeholder={`Select ${type} Account`}
							suffixIcon={<ChevronDown size={16} color={Color.BG_VANILLA_400} />}
							onChange={onAccountChange}
						/>
					</span>
				</div>
				<div className="hero-section__action-buttons">
					<Button
						variant="link"
						size="sm"
						color="secondary"
						prefix={<PencilLine size={14} />}
						onClick={onAccountSettingsModalOpen}
						testId="cloud-edit-account-btn"
					>
						Edit Account
					</Button>

					<AuthZButton
						checks={[CloudIntegrationCreatePermission]}
						variant="link"
						size="sm"
						color="secondary"
						onClick={onIntegrationModalOpen}
						prefix={<Plus size={14} />}
						testId="cloud-add-account-btn"
					>
						Add New Account
					</AuthZButton>
				</div>
			</div>
		);
	}
	return (
		<AuthZButton
			checks={[CloudIntegrationCreatePermission]}
			variant="solid"
			color="primary"
			prefix={<Plug size={14} />}
			onClick={onIntegrationModalOpen}
			size="sm"
			testId="cloud-integrate-now-btn"
		>
			Integrate Now
		</AuthZButton>
	);
}

function AccountActions({ type }: { type: IntegrationType }): JSX.Element {
	const urlQuery = useUrlQuery();
	const navigate = useAppNavigate();

	const { data: listAccountsResponse, isLoading } = useListAccounts({
		cloudProvider: type,
	});

	const accounts = useMemo((): IntegrationCloudAccount[] | undefined => {
		const raw = listAccountsResponse?.data?.accounts;

		if (!raw) {
			return undefined;
		}

		const mappedAccounts: IntegrationCloudAccount[] = [];

		if (type === IntegrationType.AWS_SERVICES) {
			raw.forEach((account) => {
				if (!account) {
					return;
				}
				const mapped = mapAccountDtoToAwsCloudAccount(account);
				if (mapped) {
					mappedAccounts.push(mapped);
				}
			});
		}

		if (type === IntegrationType.AZURE_SERVICES) {
			raw.forEach((account) => {
				if (!account) {
					return;
				}
				const mapped = mapAccountDtoToAzureCloudAccount(account);
				if (mapped) {
					mappedAccounts.push(mapped);
				}
			});
		}

		if (type === IntegrationType.GCP_SERVICES) {
			raw.forEach((account) => {
				if (!account) {
					return;
				}
				const mapped = mapAccountDtoToGcpCloudAccount(account);
				if (mapped) {
					mappedAccounts.push(mapped);
				}
			});
		}

		return mappedAccounts;
	}, [listAccountsResponse, type]);

	const initialAccount = useMemo(
		() =>
			accounts?.length
				? getAccountById(accounts, urlQuery.get('cloudAccountId') || '') ||
					accounts[0]
				: null,
		[accounts, urlQuery],
	);

	const [activeAccount, setActiveAccount] =
		useState<IntegrationCloudAccount | null>(initialAccount);

	// Update state when initial value changes
	useEffect(() => {
		if (initialAccount !== null) {
			setActiveAccount(initialAccount);
			const latestUrlQuery = new URLSearchParams(window.location.search);
			latestUrlQuery.set('cloudAccountId', initialAccount.cloud_account_id);
			navigate({ search: latestUrlQuery.toString() });
			return;
		}

		setActiveAccount(null);
		const latestUrlQuery = new URLSearchParams(window.location.search);
		latestUrlQuery.delete('cloudAccountId');
		navigate({ search: latestUrlQuery.toString() });
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [initialAccount]);

	const [isIntegrationModalOpen, setIsIntegrationModalOpen] = useState(false);

	const startAccountConnectionAttempt = (): void => {
		setIsIntegrationModalOpen(true);
		logEvent(`${type} Integration: Account connection attempt started`, {});
	};

	const [isAccountSettingsModalOpen, setIsAccountSettingsModalOpen] =
		useState(false);
	const openAccountSettings = (): void => {
		setIsAccountSettingsModalOpen(true);
		logEvent(`${type} Integration: Account settings viewed`, {
			cloudAccountId: activeAccount?.cloud_account_id,
		});
	};

	// log telemetry event when an account is viewed.
	useEffect(() => {
		if (activeAccount) {
			const { config } = activeAccount;
			let enabledRegions: string[];
			if ('regions' in config) {
				// AWS
				enabledRegions = config.regions;
			} else if ('resource_groups' in config) {
				// Azure
				enabledRegions = config.resource_groups;
			} else {
				// GCP
				enabledRegions = config.project_ids;
			}

			logEvent(`${type} Integration: Account viewed`, {
				cloudAccountId: activeAccount?.cloud_account_id,
				status: activeAccount?.status,
				enabledRegions,
			});
		}
	}, [activeAccount, type]);

	const selectOptions: SelectProps['options'] = useMemo(
		() =>
			accounts?.length
				? accounts.map((account) => ({
						value: account.cloud_account_id,
						label: account.providerAccountId,
					}))
				: [],
		[accounts],
	);

	return (
		<div className="hero-section__actions">
			<AccountActionsRenderer
				type={type}
				accounts={accounts}
				isLoading={isLoading}
				activeAccount={activeAccount}
				selectOptions={selectOptions}
				onAccountChange={(value): void => {
					if (accounts) {
						setActiveAccount(getAccountById(accounts, value));
						urlQuery.set('cloudAccountId', value);
						navigate({ search: urlQuery.toString() });
					}
				}}
				onIntegrationModalOpen={startAccountConnectionAttempt}
				onAccountSettingsModalOpen={openAccountSettings}
			/>

			{isIntegrationModalOpen && (
				<>
					{type === IntegrationType.AWS_SERVICES && (
						<AwsCloudAccountSetupModal
							onClose={(): void => setIsIntegrationModalOpen(false)}
						/>
					)}
					{type === IntegrationType.AZURE_SERVICES && (
						<AzureCloudAccountSetupModal
							onClose={(): void => setIsIntegrationModalOpen(false)}
						/>
					)}
					{type === IntegrationType.GCP_SERVICES && (
						<GcpCloudAccountSetupDrawer
							onClose={(): void => setIsIntegrationModalOpen(false)}
						/>
					)}
				</>
			)}

			{isAccountSettingsModalOpen && activeAccount && (
				<>
					{type === IntegrationType.AWS_SERVICES && (
						<AwsAccountSettingsModal
							onClose={(): void => setIsAccountSettingsModalOpen(false)}
							account={activeAccount as AwsCloudAccount}
							setActiveAccount={
								setActiveAccount as Dispatch<SetStateAction<AwsCloudAccount | null>>
							}
						/>
					)}
					{type === IntegrationType.AZURE_SERVICES && (
						<AzureAccountSettingsModal
							onClose={(): void => setIsAccountSettingsModalOpen(false)}
							account={activeAccount}
							setActiveAccount={setActiveAccount}
						/>
					)}
					{type === IntegrationType.GCP_SERVICES && (
						<GcpAccountSettingsDrawer
							onClose={(): void => setIsAccountSettingsModalOpen(false)}
							account={activeAccount}
							setActiveAccount={setActiveAccount}
						/>
					)}
				</>
			)}
		</div>
	);
}

export default AccountActions;
