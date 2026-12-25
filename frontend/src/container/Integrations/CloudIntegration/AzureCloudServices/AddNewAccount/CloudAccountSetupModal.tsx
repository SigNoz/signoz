import { useCallback, useState } from 'react';
import {
	ChevronDown,
	ChevronRight,
	SolidAlertCircle,
	SolidInfoCircle,
} from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Callout } from '@signozhq/ui/callout';
import { Drawer } from '@signozhq/ui/drawer';
import { Combobox } from '@signozhq/ui/combobox';
import type { ComboboxItemType } from '@signozhq/ui/combobox';
import { Form } from '@signozhq/ui/form';
import { Spinner } from '@signozhq/ui/spinner';
import { AZURE_REGIONS } from 'container/Integrations/constants';
import {
	IntegrationModalProps,
	ModalStateEnum,
} from 'container/Integrations/HeroSection/types';
import { Controller, FormProvider } from 'react-hook-form';

import { useIntegrationModal } from '../../../../../hooks/integration/azure/useIntegrationModal';
import AgentSetupCommand from '../../AgentSetupCommand/AgentSetupCommand';
import CloseSetupConfirm from '../../CloseSetupConfirm/CloseSetupConfirm';
import { useCloseSetupConfirm } from '../../CloseSetupConfirm/useCloseSetupConfirm';
import FieldErrorMessage from '../../FieldErrorMessage/FieldErrorMessage';
import TagsInput from 'components/TagsInput/TagsInput';
import RenderConnectionFields from '../../AmazonWebServices/RegionForm/RenderConnectionParams';

import '../../AmazonWebServices/AddNewAccount/CloudAccountSetupModal.style.scss';

const REGION_ITEMS: ComboboxItemType[] = AZURE_REGIONS.map((region) => ({
	type: 'item',
	value: region.value,
	label: `${region.label} (${region.value})`,
}));

function CloudAccountSetupModal({
	onClose,
}: IntegrationModalProps): JSX.Element {
	const {
		form,
		modalState,
		isLoading,
		connectionCommand,
		handleSubmit,
		handleClose,
		connectionParams,
		isConnectionParamsLoading,
		checkConnectionAgain,
	} = useIntegrationModal({ onClose });

	const { isConfirmOpen, setIsConfirmOpen, requestClose, handleDrawerClose } =
		useCloseSetupConfirm({
			shouldConfirm: Boolean(connectionCommand),
			onClose: handleClose,
		});

	const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(true);

	const renderAlert = useCallback((): JSX.Element | null => {
		if (modalState === ModalStateEnum.WAITING) {
			return (
				<div className="cloud-account-setup-form__alert">
					<Callout color="primary" size="sm" icon={<SolidInfoCircle />}>
						<div className="cloud-account-setup-form__alert-message">
							<Spinner size={14} />
							Waiting for Azure account connection, retrying in{' '}
							<span className="retry-time">10</span> secs...
						</div>
					</Callout>
				</div>
			);
		}

		if (modalState === ModalStateEnum.ERROR) {
			return (
				<div className="cloud-account-setup-form__alert">
					<Callout color="danger" size="sm" icon={<SolidAlertCircle />}>
						<div className="cloud-account-setup-form__alert-message">
							We couldn&apos;t establish a connection to your Azure account. Please try
							again
						</div>
					</Callout>
				</div>
			);
		}

		return null;
	}, [modalState]);

	const footerActions = (
		<>
			<Button
				size="md"
				variant="outlined"
				color="secondary"
				onClick={requestClose}
				testId="azure-cancel-btn"
			>
				Cancel
			</Button>
			{!connectionCommand && (
				<Button
					size="md"
					variant="solid"
					color="primary"
					onClick={handleSubmit}
					loading={isLoading}
					testId="azure-generate-command-btn"
				>
					Generate Command
				</Button>
			)}
			{modalState === ModalStateEnum.ERROR && connectionCommand && (
				<Button
					size="md"
					variant="solid"
					color="primary"
					onClick={checkConnectionAgain}
					testId="azure-check-connection-btn"
				>
					Check Again
				</Button>
			)}
		</>
	);

	return (
		<>
			<Drawer
				type="task"
				stack="overlay"
				open
				onClose={handleDrawerClose}
				title="Add Azure Account"
				width="wide"
				footerSuffix={footerActions}
			>
				<div className="cloud-account-setup-modal">
					<div className="cloud-account-setup-prerequisites">
						<div className="cloud-account-setup-prerequisites__title">
							Prerequisites
						</div>

						<ul className="cloud-account-setup-prerequisites__list">
							<li className="cloud-account-setup-prerequisites__list-item">
								<span className="cloud-account-setup-prerequisites__list-item-bullet">
									—
								</span>{' '}
								<span className="cloud-account-setup-prerequisites__list-item-text">
									Ensure that you&apos;re logged in to the Azure workspace which you want
									to monitor.
								</span>
							</li>
							<li className="cloud-account-setup-prerequisites__list-item">
								<span className="cloud-account-setup-prerequisites__list-item-bullet">
									—
								</span>{' '}
								<span className="cloud-account-setup-prerequisites__list-item-text">
									Ensure that you either have the{' '}
									<span className="cloud-account-setup-prerequisites__list-item-highlight">
										Owner
									</span>{' '}
									role OR
								</span>
							</li>
							<li className="cloud-account-setup-prerequisites__list-item">
								<span className="cloud-account-setup-prerequisites__list-item-bullet">
									—
								</span>{' '}
								<span className="cloud-account-setup-prerequisites__list-item-text">
									Both the{' '}
									<span className="cloud-account-setup-prerequisites__list-item-highlight">
										Contributor
									</span>{' '}
									and{' '}
									<span className="cloud-account-setup-prerequisites__list-item-highlight">
										user access admin
									</span>{' '}
									roles
								</span>
							</li>
						</ul>
					</div>

					<div className="cloud-account-setup-how-it-works-accordion">
						<div
							className={`cloud-account-setup-how-it-works-accordion__title ${
								isHowItWorksOpen ? 'open' : ''
							}`}
						>
							<Button
								size="md"
								variant="link"
								color="secondary"
								icon
								aria-label="How it works"
								onClick={(): void => setIsHowItWorksOpen(!isHowItWorksOpen)}
							>
								{isHowItWorksOpen ? <ChevronDown /> : <ChevronRight />}
							</Button>

							<span className="cloud-account-setup-how-it-works-accordion__title-text">
								How it works?
							</span>
						</div>
						{isHowItWorksOpen && (
							<div className="cloud-account-setup-how-it-works-accordion__description">
								<div className="cloud-account-setup-how-it-works-accordion__description-item">
									SigNoz will create new resource-group to manage the resources required
									for this integration. The following steps will create a User-Assigned
									Managed Identity with the necessary permissions and follows the
									Principle of Least Privilege.
								</div>
								<div className="cloud-account-setup-how-it-works__description-item">
									Once the Integration template is deployed, you can enable the services
									you want to monitor right here in Signoz dashboard.
								</div>
							</div>
						)}
					</div>

					<FormProvider {...form}>
						<Form onSubmit={(): void => void handleSubmit()}>
							<div className="cloud-account-setup-form">
								<div className="cloud-account-setup-form__content">
									{connectionCommand ? (
										<AgentSetupCommand
											description="Run this command in Azure Cloud Shell (Bash), or in a terminal where the Azure CLI is signed in to the subscription you want to monitor. It contains your SigNoz keys, so do not share it."
											command={connectionCommand}
											testId="azure-agent-command"
										/>
									) : (
										<>
											<div className="cloud-account-setup-form__form-group">
												<div className="cloud-account-setup-form__title">
													Where should we deploy the SigNoz collector resources?
												</div>
												<div className="cloud-account-setup-form__description">
													Choose the Azure region for deployment.
												</div>
												<Controller
													name="region"
													control={form.control}
													rules={{ required: 'Please select a region' }}
													render={({ field, fieldState }): JSX.Element => (
														<>
															<Combobox
																testId="azure-deployment-region-select"
																aria-label="Deployment region"
																placeholder="e.g. East US"
																searchInputProps={{ placeholder: 'Search regions…' }}
																items={REGION_ITEMS}
																value={field.value}
																onChange={(value): void => field.onChange(value ?? '')}
																onBlur={field.onBlur}
															/>
															<FieldErrorMessage error={fieldState.error} />
														</>
													)}
												/>
											</div>

											<div className="cloud-account-setup-form__form-group">
												<div className="cloud-account-setup-form__title">
													Which resource groups do you want to monitor?
												</div>
												<div className="cloud-account-setup-form__description">
													Add one or more Azure resource group names.
												</div>
												<Controller
													name="resourceGroups"
													control={form.control}
													rules={{ required: 'Please add at least one resource group' }}
													render={({ field, fieldState }): JSX.Element => (
														<>
															<TagsInput
																testId="azure-resource-groups-select"
																ariaLabel="Resource groups"
																placeholder="e.g. prod-platform-rg"
																searchPlaceholder="Type a resource group and press Enter"
																value={field.value}
																onChange={field.onChange}
															/>
															<FieldErrorMessage error={fieldState.error} />
														</>
													)}
												/>
											</div>

											<RenderConnectionFields
												isConnectionParamsLoading={isConnectionParamsLoading}
												connectionParams={connectionParams}
											/>
										</>
									)}

									{renderAlert()}

									{modalState === ModalStateEnum.WAITING && (
										<div className="cloud-account-setup-status-message">
											After running the command, return here and wait for automatic
											connection detection.
										</div>
									)}
								</div>
							</div>
						</Form>
					</FormProvider>
				</div>
			</Drawer>
			<CloseSetupConfirm
				providerName="Azure"
				testIdPrefix="azure"
				open={isConfirmOpen}
				onOpenChange={setIsConfirmOpen}
				onConfirm={handleClose}
			/>
		</>
	);
}

export default CloudAccountSetupModal;
