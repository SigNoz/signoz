import { useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Callout } from '@signozhq/ui/callout';
import { Dialog } from '@signozhq/ui/dialog';
import { Input } from '@signozhq/ui/input';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { Switch } from '@signozhq/ui/switch';
import { toast } from '@signozhq/ui/toast';
import {
	ConnectorAuthModeDTO,
	type CatalogEntryDTO,
	type ConnectionDetailDTO,
} from 'api/ai-assistant/connectors.types';
import { resolveAssistantError } from 'container/AIAssistant/utils/resolveAssistantError';

import ConnectorLogo from './ConnectorLogo';
import CredentialFieldsSection from './CredentialFieldsSection';
import { useCreateConnectorConnection } from 'pages/Settings/AIConnectors/hooks/useConnectors';
import { CONNECTOR_DOCS_URLS } from 'pages/Settings/AIConnectors/constants';
import {
	areRequiredCredentialsFilled,
	buildIdempotencyKey,
	collectTrimmedCredentials,
	isValidNamespaceSlug,
} from 'pages/Settings/AIConnectors/utils';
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
	const createMutation = useCreateConnectorConnection();
	const [displayName, setDisplayName] = useState('');
	const [namespaceSlug, setNamespaceSlug] = useState('');
	const [providerSite, setProviderSite] = useState('');
	const [authMode, setAuthMode] = useState<ConnectorAuthModeDTO>(
		ConnectorAuthModeDTO.api_app_key,
	);
	const [credentials, setCredentials] = useState<Record<string, string>>({});
	const [resourcesEnabled, setResourcesEnabled] = useState(true);
	const [routingNote, setRoutingNote] = useState('');
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const idempotencyKeyRef = useRef<string>('');

	useEffect(() => {
		if (!entry) {
			return;
		}
		setDisplayName(entry.displayName);
		setNamespaceSlug('');
		setProviderSite(entry.defaultSite);
		setAuthMode(entry.authRecipes[0]?.mode ?? ConnectorAuthModeDTO.api_app_key);
		setCredentials({});
		setResourcesEnabled(true);
		setRoutingNote('');
		setErrorMessage(null);
		idempotencyKeyRef.current = buildIdempotencyKey(entry.connectorKey);
	}, [entry]);

	const selectedRecipe = useMemo(() => {
		if (!entry) {
			return undefined;
		}
		return (
			entry.authRecipes.find((recipe) => recipe.mode === authMode) ??
			entry.authRecipes[0]
		);
	}, [entry, authMode]);

	const siteItems = useMemo(
		() =>
			(entry?.sites ?? []).map((site) => ({
				type: SelectItemKind.Item,
				value: site.code,
				label: site.label,
			})),
		[entry],
	);

	if (!entry) {
		return null;
	}

	const resetIdempotencyKey = (): void => {
		idempotencyKeyRef.current = buildIdempotencyKey(entry.connectorKey);
	};

	const slugValid = isValidNamespaceSlug(namespaceSlug);
	const requiredFieldsFilled = selectedRecipe
		? areRequiredCredentialsFilled(selectedRecipe.fields, credentials)
		: false;
	const canSubmit =
		displayName.trim().length > 0 &&
		slugValid &&
		requiredFieldsFilled &&
		!createMutation.isLoading;

	const handleSubmit = async (): Promise<void> => {
		if (!canSubmit || !selectedRecipe) {
			return;
		}
		setErrorMessage(null);
		try {
			const created = await createMutation.mutateAsync({
				body: {
					connectorKey: entry.connectorKey,
					displayName: displayName.trim(),
					namespaceSlug: namespaceSlug.trim() || undefined,
					providerSite: providerSite || undefined,
					authMode: selectedRecipe.mode,
					credentials: collectTrimmedCredentials(selectedRecipe.fields, credentials),
					resourcesEnabled,
					routingNote: routingNote.trim() || undefined,
				},
				idempotencyKey: idempotencyKeyRef.current,
			});
			toast.success(
				`${created.displayName} connected (${created.toolCount} tools discovered)`,
			);
			onCreated(created);
		} catch (err) {
			const resolved = resolveAssistantError(
				err,
				'Failed to connect external MCP server.',
			);
			setErrorMessage(resolved.message);
		}
	};

	const footer = (
		<div className={styles.footerActions}>
			<Button
				size="sm"
				variant="outlined"
				color="secondary"
				disabled={createMutation.isLoading}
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
				loading={createMutation.isLoading}
				disabled={!canSubmit}
				disabledTooltip="Fill in all required fields with a valid slug"
				testId="connect-connector-submit"
				onClick={(): void => {
					void handleSubmit();
				}}
			>
				Verify &amp; Connect
			</Button>
		</div>
	);

	const docsUrl = CONNECTOR_DOCS_URLS[entry.connectorKey];
	const docsLink = docsUrl
		? { url: docsUrl, label: `${entry.displayName} setup docs` }
		: undefined;

	return (
		<Dialog
			open
			onClose={(): void => {
				if (!createMutation.isLoading) {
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
				{errorMessage && (
					<Callout
						color="danger"
						size="sm"
						icon={<CircleAlert />}
						testId="connect-connector-error"
					>
						<strong>Connection failed:</strong> {errorMessage}
					</Callout>
				)}

				<div className={styles.fieldRow}>
					<div className={styles.field}>
						<label className={styles.label} htmlFor="connector-display-name">
							Display name
						</label>
						<Input
							id="connector-display-name"
							value={displayName}
							placeholder={entry.displayName}
							disabled={createMutation.isLoading}
							disabledTooltip="Verification in progress"
							testId="connector-display-name-input"
							onChange={(e): void => {
								setDisplayName(e.target.value);
								resetIdempotencyKey();
							}}
						/>
					</div>

					<div className={styles.field}>
						<label className={styles.label} htmlFor="connector-namespace-slug">
							Namespace slug (optional)
						</label>
						<Input
							id="connector-namespace-slug"
							value={namespaceSlug}
							placeholder={entry.defaultNamespaceSlug}
							disabled={createMutation.isLoading}
							disabledTooltip="Verification in progress"
							testId="connector-slug-input"
							onChange={(e): void => {
								setNamespaceSlug(e.target.value);
								resetIdempotencyKey();
							}}
						/>
						{!slugValid && (
							<span className={styles.fieldError}>
								Use lowercase letters, digits, or single underscores (max 40 chars).
							</span>
						)}
					</div>
				</div>

				{siteItems.length > 0 && (
					<div className={styles.field}>
						<label className={styles.label} htmlFor="connector-site-select">
							Region / site
						</label>
						<Select
							id="connector-site-select"
							placeholder="Select region"
							items={siteItems}
							value={providerSite}
							disabled={createMutation.isLoading}
							disabledTooltip="Verification in progress"
							testId="connector-site-select"
							onChange={(next): void => {
								if (typeof next === 'string') {
									setProviderSite(next);
									resetIdempotencyKey();
								}
							}}
						/>
					</div>
				)}

				<CredentialFieldsSection
					authRecipes={entry.authRecipes}
					docsLink={docsLink}
					selectedAuthMode={authMode}
					credentials={credentials}
					disabled={createMutation.isLoading}
					idPrefix="connector-cred"
					testIdPrefix="connector-cred"
					onAuthModeChange={(nextMode): void => {
						setAuthMode(nextMode);
						setCredentials({});
						resetIdempotencyKey();
					}}
					onCredentialChange={(fieldName, value): void => {
						setCredentials((prev) => ({ ...prev, [fieldName]: value }));
						resetIdempotencyKey();
					}}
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
						value={resourcesEnabled}
						disabled={createMutation.isLoading}
						disabledTooltip="Verification in progress"
						testId="connector-resources-switch"
						onChange={(checked): void => {
							setResourcesEnabled(checked);
							resetIdempotencyKey();
						}}
					/>
				</div>

				<div className={styles.field}>
					<label className={styles.label} htmlFor="connector-routing-note">
						Routing note for Noz (optional)
					</label>
					<Input
						id="connector-routing-note"
						value={routingNote}
						placeholder="e.g., Use for legacy APM services not yet migrated to SigNoz"
						disabled={createMutation.isLoading}
						disabledTooltip="Verification in progress"
						testId="connector-routing-note-input"
						onChange={(e): void => {
							setRoutingNote(e.target.value);
							resetIdempotencyKey();
						}}
					/>
				</div>
			</div>
		</Dialog>
	);
}
