import { CircleAlert } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Callout } from '@signozhq/ui/callout';
import { Dialog } from '@signozhq/ui/dialog';
import { Input } from '@signozhq/ui/input';
import { Select } from '@signozhq/ui/select';
import { Switch } from '@signozhq/ui/switch';
import type {
	CatalogEntryDTO,
	ConnectionDetailDTO,
} from 'api/ai-assistant/connectors.types';

import ConnectorLogo from 'components/ConnectorLogo/ConnectorLogo';
import CredentialFieldsSection from 'pages/Settings/AIConnectors/components/CredentialFieldsSection/CredentialFieldsSection';
import { CONNECTOR_CREDENTIAL_DOCS } from 'pages/Settings/AIConnectors/constants';
import { useConnectConnectorForm } from './hooks/useConnectConnectorForm';
import styles from './ConnectConnectorDialog.module.scss';

interface ConnectConnectorDialogProps {
	entry: CatalogEntryDTO | null;
	onClose: () => void;
	onCreated: (connection: ConnectionDetailDTO) => void;
}

export default function ConnectConnectorDialog({
	entry,
	onClose,
	onCreated,
}: ConnectConnectorDialogProps): JSX.Element | null {
	const form = useConnectConnectorForm(entry, onCreated);

	if (!entry) {
		return null;
	}

	const footer = (
		<div className={styles.footerActions}>
			<Button
				size="sm"
				variant="outlined"
				color="secondary"
				disabled={form.isSubmitting}
				disabledTooltip="Verification in progress"
				testId="connect-connector-cancel"
				onClick={onClose}
			>
				Cancel
			</Button>
			<Button
				size="sm"
				variant="solid"
				color="primary"
				loading={form.isSubmitting}
				disabled={!form.canSubmit}
				disabledTooltip="Fill in all required fields with a valid slug"
				testId="connect-connector-submit"
				onClick={(): void => {
					void form.submit();
				}}
			>
				Verify &amp; Connect
			</Button>
		</div>
	);

	const docsLink =
		CONNECTOR_CREDENTIAL_DOCS[entry.connectorKey]?.[form.authMode];

	return (
		<Dialog
			open
			onClose={(): void => {
				if (!form.isSubmitting) {
					onClose();
				}
			}}
			title={`Connect ${entry.displayName}`}
			titleIcon={<ConnectorLogo iconKey={entry.iconKey} size={18} />}
			width="base"
			testId="connect-connector-dialog"
			footerSuffix={footer}
		>
			<div className={styles.form}>
				{form.errorMessage && (
					<Callout
						color="danger"
						size="sm"
						icon={<CircleAlert />}
						testId="connect-connector-error"
					>
						<strong>Connection failed:</strong> {form.errorMessage}
					</Callout>
				)}

				<div className={styles.fieldRow}>
					<div className={styles.field}>
						<label className={styles.label} htmlFor="connector-display-name">
							Display name
						</label>
						<Input
							id="connector-display-name"
							value={form.displayName}
							placeholder={entry.displayName}
							disabled={form.isSubmitting}
							disabledTooltip="Verification in progress"
							testId="connector-display-name-input"
							onChange={(e): void => {
								form.setDisplayName(e.target.value);
							}}
						/>
					</div>

					<div className={styles.field}>
						<label className={styles.label} htmlFor="connector-namespace-slug">
							Namespace slug (optional)
						</label>
						<Input
							id="connector-namespace-slug"
							value={form.namespaceSlug}
							placeholder={entry.defaultNamespaceSlug}
							disabled={form.isSubmitting}
							disabledTooltip="Verification in progress"
							testId="connector-slug-input"
							onChange={(e): void => {
								form.setNamespaceSlug(e.target.value);
							}}
						/>
						{!form.slugValid && (
							<span className={styles.fieldError}>
								Use lowercase letters, digits, or single underscores (max 40 chars).
							</span>
						)}
					</div>
				</div>

				{form.siteItems.length > 0 && (
					<div className={styles.field}>
						<label className={styles.label} htmlFor="connector-site-select">
							Region / site
						</label>
						<Select
							id="connector-site-select"
							placeholder="Select region"
							items={form.siteItems}
							value={form.providerSite}
							disabled={form.isSubmitting}
							disabledTooltip="Verification in progress"
							testId="connector-site-select"
							onChange={(next): void => {
								if (typeof next === 'string') {
									form.setProviderSite(next);
								}
							}}
						/>
					</div>
				)}

				<CredentialFieldsSection
					authRecipes={entry.authRecipes}
					docsLink={docsLink}
					selectedAuthMode={form.authMode}
					credentials={form.credentials}
					disabled={form.isSubmitting}
					idPrefix="connector-cred"
					testIdPrefix="connector-cred"
					onAuthModeChange={form.setAuthMode}
					onCredentialChange={form.setCredential}
				/>

				<span className={styles.hint}>
					Credentials are encrypted at rest and verified against the upstream MCP
					server before saving.
				</span>

				<div className={styles.switchRow}>
					<div className={styles.switchCopy}>
						<span className={styles.label}>Expose MCP resources</span>
						<span className={styles.hint}>
							Allow Noz to inspect read-only resources published by this server.
						</span>
					</div>
					<Switch
						color="primary"
						textPlacement="right"
						aria-label="Expose MCP resources"
						value={form.resourcesEnabled}
						disabled={form.isSubmitting}
						disabledTooltip="Verification in progress"
						testId="connector-resources-switch"
						onChange={form.setResourcesEnabled}
					/>
				</div>

				<div className={styles.field}>
					<label className={styles.label} htmlFor="connector-routing-note">
						Routing note for Noz (optional)
					</label>
					<Input
						id="connector-routing-note"
						value={form.routingNote}
						placeholder="e.g., Use for legacy APM services not yet migrated to SigNoz"
						disabled={form.isSubmitting}
						disabledTooltip="Verification in progress"
						testId="connector-routing-note-input"
						onChange={(e): void => {
							form.setRoutingNote(e.target.value);
						}}
					/>
				</div>
			</div>
		</Dialog>
	);
}
