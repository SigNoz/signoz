import { Controller, FormProvider, useWatch } from 'react-hook-form';
import { CircleAlert } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Dialog } from '@signozhq/ui/dialog';
import { Form } from '@signozhq/ui/form';
import { InputField } from '@signozhq/ui/input';
import { SelectField, SelectItemKind } from '@signozhq/ui/select';
import { Switch } from '@signozhq/ui/switch';
import { Typography } from '@signozhq/ui/typography';
import type {
	CatalogEntryResponseDTO,
	ConnectionDetailResponseDTO,
} from '@signozhq/noz-client';

import ConnectorLogo from 'components/ConnectorLogo/ConnectorLogo';
import ConnectConnectorDialogFooter from './components/ConnectConnectorDialogFooter/ConnectConnectorDialogFooter';
import CredentialFieldsSection from 'pages/Settings/AIConnectors/components/CredentialFieldsSection/CredentialFieldsSection';
import {
	CONNECT_DISABLED_TOOLTIP,
	CONNECTOR_CREDENTIAL_DOCS,
} from 'pages/Settings/AIConnectors/constants';
import { isValidNamespaceSlug } from 'pages/Settings/AIConnectors/utils';
import { CONNECT_CONNECTOR_FORM_ID } from './constants';
import { useConnectConnectorForm } from './hooks/useConnectConnectorForm';
import styles from './ConnectConnectorDialog.module.scss';

interface ConnectConnectorDialogProps {
	entry: CatalogEntryResponseDTO;
	onClose: () => void;
	onCreated: (connection: ConnectionDetailResponseDTO) => void;
}

export default function ConnectConnectorDialog({
	entry,
	onClose,
	onCreated,
}: ConnectConnectorDialogProps): JSX.Element {
	const { form, submit, isSubmitting, errorMessage } = useConnectConnectorForm(
		entry,
		onCreated,
	);
	const { control, formState } = form;
	const authMode = useWatch({ control, name: 'authMode' });
	const docsLink = CONNECTOR_CREDENTIAL_DOCS[entry.connectorKey]?.[authMode];
	const siteItems = entry.sites.map((site) => ({
		type: SelectItemKind.Item,
		value: site.code,
		label: site.label,
	}));

	return (
		<Dialog
			open
			onClose={(): void => {
				if (!isSubmitting) {
					onClose();
				}
			}}
			title={`Connect ${entry.displayName}`}
			titleIcon={<ConnectorLogo iconKey={entry.iconKey} size={18} />}
			width="base"
			testId="connect-connector-dialog"
			footerSuffix={
				<ConnectConnectorDialogFooter
					formId={CONNECT_CONNECTOR_FORM_ID}
					isSubmitting={isSubmitting}
					canSubmit={formState.isValid && !isSubmitting}
					onCancel={onClose}
				/>
			}
		>
			<FormProvider {...form}>
				<div className={styles.body}>
					<Form
						id={CONNECT_CONNECTOR_FORM_ID}
						testId="connect-connector-form"
						onSubmit={(): void => {
							void submit();
						}}
					>
						{errorMessage && (
							<Callout
								color="danger"
								size="sm"
								icon={<CircleAlert />}
								testId="connect-connector-error"
							>
								<Typography
									as="span"
									variant="paragraph"
									size="base"
									weight="bold"
									color="inherit"
									textOverflow="wrap"
								>
									Connection failed:
								</Typography>{' '}
								{errorMessage}
							</Callout>
						)}

						<div className={styles.fieldRow}>
							<Controller
								control={control}
								name="displayName"
								rules={{
									validate: (value): true | string =>
										value.trim().length > 0 || 'Enter a display name',
								}}
								render={({ field, fieldState }): JSX.Element => (
									<InputField
										label="Display name"
										required
										error={fieldState.error?.message}
										placeholder={entry.displayName}
										disabled={isSubmitting}
										disabledTooltip={CONNECT_DISABLED_TOOLTIP}
										testId="connector-display-name-input"
										{...field}
									/>
								)}
							/>
							<Controller
								control={control}
								name="namespaceSlug"
								rules={{
									validate: (value): true | string =>
										isValidNamespaceSlug(value) ||
										'Use lowercase letters, digits, or single underscores (max 40 chars).',
								}}
								render={({ field, fieldState }): JSX.Element => (
									<InputField
										label="Namespace slug"
										error={fieldState.error?.message}
										placeholder={entry.defaultNamespaceSlug}
										disabled={isSubmitting}
										disabledTooltip={CONNECT_DISABLED_TOOLTIP}
										testId="connector-slug-input"
										{...field}
									/>
								)}
							/>
						</div>

						{siteItems.length > 0 && (
							<Controller
								control={control}
								name="providerSite"
								render={({ field }): JSX.Element => (
									<SelectField
										label="Region / site"
										placeholder="Select region"
										items={siteItems}
										value={field.value}
										disabled={isSubmitting}
										disabledTooltip={CONNECT_DISABLED_TOOLTIP}
										testId="connector-site-select"
										onChange={(next): void => {
											if (typeof next === 'string') {
												field.onChange(next);
											}
										}}
									/>
								)}
							/>
						)}

						<CredentialFieldsSection
							authRecipes={entry.authRecipes}
							docsLink={docsLink}
							disabled={isSubmitting}
							testIdPrefix="connector-cred"
						/>

						<Typography
							as="p"
							variant="paragraph"
							size="base"
							weight="regular"
							color="tertiary"
							textOverflow="wrap"
						>
							Credentials are encrypted at rest and verified against the upstream MCP
							server before saving.
						</Typography>

						<Controller
							control={control}
							name="resourcesEnabled"
							render={({ field }): JSX.Element => (
								<div className={styles.switchRow}>
									<div className={styles.switchCopy}>
										<Typography
											as="span"
											variant="label"
											size="base"
											weight="medium"
											color="main"
											textOverflow="wrap"
										>
											Expose MCP resources
										</Typography>
										<Typography
											as="span"
											variant="paragraph"
											size="base"
											weight="regular"
											color="tertiary"
											textOverflow="wrap"
										>
											Allow Noz to inspect read-only resources published by this server.
										</Typography>
									</div>
									<Switch
										color="primary"
										textPlacement="right"
										aria-label="Expose MCP resources"
										value={field.value}
										disabled={isSubmitting}
										disabledTooltip={CONNECT_DISABLED_TOOLTIP}
										testId="connector-resources-switch"
										onChange={field.onChange}
									/>
								</div>
							)}
						/>

						<Controller
							control={control}
							name="routingNote"
							render={({ field }): JSX.Element => (
								<InputField
									label="Routing note for Noz"
									placeholder="e.g., Use for legacy APM services not yet migrated to SigNoz"
									disabled={isSubmitting}
									disabledTooltip={CONNECT_DISABLED_TOOLTIP}
									testId="connector-routing-note-input"
									{...field}
								/>
							)}
						/>
					</Form>
				</div>
			</FormProvider>
		</Dialog>
	);
}
