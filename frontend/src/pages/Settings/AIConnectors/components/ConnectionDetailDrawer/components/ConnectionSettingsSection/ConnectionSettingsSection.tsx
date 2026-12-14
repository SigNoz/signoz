import { useMemo } from 'react';
import { Switch } from '@signozhq/ui/switch';
import { Typography } from '@signozhq/ui/typography';
import type {
	CatalogEntryResponseDTO,
	ConnectionDetailResponseDTO,
	ConnectorAuthModeDTO,
	UpdateConnectionRequestDTO,
} from '@signozhq/noz-client';
import { AuthZGuard } from 'lib/authz/components/AuthZGuard/AuthZGuard';
import { buildAIConnectorUpdatePermission } from 'lib/authz/hooks/useAuthZ/permissions/ai-connector.permissions';

import ConnectionCredentialRotation from './components/ConnectionCredentialRotation/ConnectionCredentialRotation';
import RoutingNoteForm from './components/RoutingNoteForm/RoutingNoteForm';
import { useConnectionUpdateLock } from 'pages/Settings/AIConnectors/hooks/useConnectionUpdateLock';
import { getAuthModeLabel } from 'pages/Settings/AIConnectors/utils';
import styles from './ConnectionSettingsSection.module.scss';

interface ConnectionSettingsSectionProps {
	detail: ConnectionDetailResponseDTO;
	catalogEntry?: CatalogEntryResponseDTO;
	isUpdating: boolean;
	onUpdate: (
		body: UpdateConnectionRequestDTO,
		successMessage: string,
	) => Promise<boolean>;
}

export default function ConnectionSettingsSection({
	detail,
	catalogEntry,
	isUpdating,
	onUpdate,
}: ConnectionSettingsSectionProps): JSX.Element {
	const maskedEntries = Object.entries(detail.maskedCredentials ?? {});
	const updateChecks = useMemo(
		() => [buildAIConnectorUpdatePermission(detail.id)],
		[detail.id],
	);
	const updateLock = useConnectionUpdateLock(detail.id);

	return (
		<div className={styles.stack}>
			<AuthZGuard checks={updateChecks} onFailRenderContent={false}>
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
				</section>
			</AuthZGuard>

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
						disabled={updateLock.disabled || isUpdating}
						disabledTooltip={
							updateLock.disabled ? updateLock.disabledTooltip : 'Saving changes'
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
						disabled={updateLock.disabled || isUpdating}
						disabledTooltip={
							updateLock.disabled ? updateLock.disabledTooltip : 'Saving changes'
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

				<RoutingNoteForm
					routingNote={detail.routingNote}
					updateLock={updateLock}
					isUpdating={isUpdating}
					onSave={(routingNote): Promise<boolean> =>
						onUpdate({ routingNote }, 'Routing note saved')
					}
				/>
			</section>
		</div>
	);
}
