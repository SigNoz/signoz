import { useEffect, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Switch } from '@signozhq/ui/switch';
import type {
	CatalogEntryDTO,
	ConnectionDetailDTO,
	ConnectorAuthModeDTO,
	UpdateConnectionRequestDTO,
} from 'api/ai-assistant/connectors.types';

import ConnectionCredentialRotation from './components/ConnectionCredentialRotation/ConnectionCredentialRotation';
import { getAuthModeLabel } from 'pages/Settings/AIConnectors/utils';
import styles from './ConnectionSettingsSection.module.scss';

interface ConnectionSettingsSectionProps {
	detail: ConnectionDetailDTO;
	catalogEntry?: CatalogEntryDTO;
	isAdmin: boolean;
	isUpdating: boolean;
	onUpdate: (
		body: UpdateConnectionRequestDTO,
		successMessage: string,
	) => Promise<boolean>;
}

export default function ConnectionSettingsSection({
	detail,
	catalogEntry,
	isAdmin,
	isUpdating,
	onUpdate,
}: ConnectionSettingsSectionProps): JSX.Element {
	const [routingNoteDraft, setRoutingNoteDraft] = useState(
		detail.routingNote ?? '',
	);

	useEffect(() => {
		setRoutingNoteDraft(detail.routingNote ?? '');
	}, [detail.id, detail.routingNote]);

	const routingNoteDirty = routingNoteDraft !== (detail.routingNote ?? '');
	const maskedEntries = Object.entries(detail.maskedCredentials ?? {});

	return (
		<div className={styles.stack}>
			<section className={styles.card}>
				<div className={styles.cardHeader}>
					<h4 className={styles.cardTitle}>Credentials</h4>
					<span className={styles.metaText}>
						{getAuthModeLabel(detail.authMode)}
					</span>
				</div>

				{maskedEntries.length > 0 && (
					<div className={styles.credentialList}>
						{maskedEntries.map(([key, maskedValue]) => (
							<div
								key={key}
								className={styles.credentialRow}
								data-testid={`masked-cred-${key}`}
							>
								<span className={styles.credentialKey}>{key}</span>
								<code className={styles.credentialValue}>{maskedValue}</code>
							</div>
						))}
					</div>
				)}

				{isAdmin && (
					<ConnectionCredentialRotation
						catalogEntry={catalogEntry}
						currentAuthMode={detail.authMode}
						isUpdating={isUpdating}
						onRotate={(
							authMode: ConnectorAuthModeDTO,
							credentials: Record<string, string>,
						): Promise<boolean> =>
							onUpdate({ authMode, credentials }, 'Credentials rotated and verified')
						}
					/>
				)}
			</section>

			<section className={styles.card}>
				<h4 className={styles.cardTitle}>Settings</h4>

				<div className={styles.switchRow}>
					<div className={styles.switchCopy}>
						<span className={styles.switchLabel}>Connector enabled</span>
						<span className={styles.metaText}>
							Pause without deleting credentials or tool policies.
						</span>
					</div>
					<Switch
						color="primary"
						textPlacement="right"
						aria-label="Connector enabled"
						value={detail.enabled}
						disabled={!isAdmin || isUpdating}
						disabledTooltip={
							isAdmin
								? 'Saving changes'
								: 'Only workspace admins can modify connectors'
						}
						testId="drawer-enabled-switch"
						onChange={(checked): void => {
							void onUpdate(
								{ enabled: checked },
								checked ? 'Connector enabled' : 'Connector paused',
							);
						}}
					/>
				</div>

				<div className={styles.switchRow}>
					<div className={styles.switchCopy}>
						<span className={styles.switchLabel}>Expose MCP resources</span>
						<span className={styles.metaText}>
							{detail.resourceCount} discovered resources available to Noz.
						</span>
					</div>
					<Switch
						color="primary"
						textPlacement="right"
						aria-label="Expose MCP resources"
						value={detail.resourcesEnabled}
						disabled={!isAdmin || isUpdating}
						disabledTooltip={
							isAdmin
								? 'Saving changes'
								: 'Only workspace admins can modify connectors'
						}
						testId="drawer-resources-switch"
						onChange={(checked): void => {
							void onUpdate(
								{ resourcesEnabled: checked },
								checked ? 'Resources enabled' : 'Resources disabled',
							);
						}}
					/>
				</div>

				<div className={styles.noteRow}>
					<label className={styles.switchLabel} htmlFor="drawer-routing-note">
						Routing note for Noz
					</label>
					<div className={styles.noteControls}>
						<Input
							id="drawer-routing-note"
							value={routingNoteDraft}
							placeholder="Optional guidance on when Noz should query this connector"
							disabled={!isAdmin || isUpdating}
							disabledTooltip={
								isAdmin
									? 'Saving changes'
									: 'Only workspace admins can modify connectors'
							}
							testId="drawer-routing-note-input"
							onChange={(e): void => setRoutingNoteDraft(e.target.value)}
						/>
						{isAdmin && routingNoteDirty && (
							<Button
								size="sm"
								variant="solid"
								color="primary"
								loading={isUpdating}
								testId="drawer-save-note-button"
								onClick={(): void => {
									void onUpdate(
										{ routingNote: routingNoteDraft.trim() || null },
										'Routing note saved',
									);
								}}
							>
								Save
							</Button>
						)}
					</div>
				</div>
			</section>
		</div>
	);
}
