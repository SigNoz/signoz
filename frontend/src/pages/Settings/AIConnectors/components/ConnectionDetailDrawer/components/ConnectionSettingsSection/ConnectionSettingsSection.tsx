import { useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Switch } from '@signozhq/ui/switch';
import { Typography } from '@signozhq/ui/typography';
import type {
	CatalogEntryDTO,
	ConnectionDetailDTO,
	ConnectorAuthModeDTO,
	UpdateConnectionRequestDTO,
} from 'api/ai-assistant/connectors.types';

import ConnectionCredentialRotation from './components/ConnectionCredentialRotation/ConnectionCredentialRotation';
import { AIConnectorUpdateAction } from 'pages/Settings/AIConnectors/events';
import type { ConnectionUpdateAnalytics } from 'pages/Settings/AIConnectors/types';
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
		analytics: ConnectionUpdateAnalytics,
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

	const routingNoteDirty = routingNoteDraft !== (detail.routingNote ?? '');
	const maskedEntries = Object.entries(detail.maskedCredentials);

	return (
		<div className={styles.stack}>
			<section className={styles.card}>
				<div className={styles.cardHeader}>
					<Typography
						as="h4"
						variant="label"
						size="medium"
						weight="medium"
						color="main"
						textOverflow="wrap"
					>
						Credentials
					</Typography>
					<Typography
						as="span"
						variant="label"
						size="base"
						weight="regular"
						color="tertiary"
						textOverflow="visible"
					>
						{getAuthModeLabel(detail.authMode)}
					</Typography>
				</div>

				{maskedEntries.length > 0 && (
					<div className={styles.credentialList}>
						{maskedEntries.map(([key, maskedValue]) => (
							<div
								key={key}
								className={styles.credentialRow}
								data-testid={`masked-cred-${key}`}
							>
								<Typography
									as="span"
									variant="label"
									size="base"
									weight="regular"
									color="secondary"
									textOverflow="visible"
								>
									{key}
								</Typography>
								<Typography
									as="code"
									variant="code"
									size="base"
									weight="regular"
									color="main"
									textOverflow="visible"
								>
									{maskedValue}
								</Typography>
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
							onUpdate({ authMode, credentials }, 'Credentials rotated and verified', {
								action: AIConnectorUpdateAction.RotateCredentials,
								attributes: { authMode },
							})
						}
					/>
				)}
			</section>

			<section className={styles.card}>
				<Typography
					as="h4"
					variant="label"
					size="medium"
					weight="medium"
					color="main"
					textOverflow="wrap"
				>
					Settings
				</Typography>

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
							Connector enabled
						</Typography>
						<Typography
							as="span"
							variant="paragraph"
							size="base"
							weight="regular"
							color="tertiary"
							textOverflow="wrap"
						>
							Pause without deleting credentials or tool policies.
						</Typography>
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
								{
									action: checked
										? AIConnectorUpdateAction.Enable
										: AIConnectorUpdateAction.Pause,
								},
							);
						}}
					/>
				</div>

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
							{detail.resourceCount} discovered resources available to Noz.
						</Typography>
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
								{
									action: checked
										? AIConnectorUpdateAction.EnableResources
										: AIConnectorUpdateAction.DisableResources,
								},
							);
						}}
					/>
				</div>

				<div className={styles.noteRow}>
					<Typography
						as="label"
						htmlFor="drawer-routing-note"
						variant="label"
						size="base"
						weight="medium"
						color="main"
						textOverflow="wrap"
					>
						Routing note for Noz
					</Typography>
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
									const routingNote = routingNoteDraft.trim() || null;
									void onUpdate({ routingNote }, 'Routing note saved', {
										action: routingNote
											? AIConnectorUpdateAction.SaveRoutingNote
											: AIConnectorUpdateAction.ClearRoutingNote,
									});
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
