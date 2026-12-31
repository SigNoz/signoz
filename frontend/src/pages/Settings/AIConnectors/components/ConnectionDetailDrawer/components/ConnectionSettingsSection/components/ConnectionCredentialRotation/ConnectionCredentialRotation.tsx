import { useMemo, useState } from 'react';
import { KeyRound } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import {
	ConnectorAuthModeDTO,
	type CatalogEntryDTO,
} from 'api/ai-assistant/connectors.types';

import CredentialFieldsSection from 'pages/Settings/AIConnectors/components/CredentialFieldsSection/CredentialFieldsSection';
import {
	areRequiredCredentialsFilled,
	collectTrimmedCredentials,
} from 'pages/Settings/AIConnectors/utils';
import styles from './ConnectionCredentialRotation.module.scss';

interface ConnectionCredentialRotationProps {
	catalogEntry?: CatalogEntryDTO;
	currentAuthMode?: ConnectorAuthModeDTO | null;
	isUpdating: boolean;
	onRotate: (
		authMode: ConnectorAuthModeDTO,
		credentials: Record<string, string>,
	) => Promise<boolean>;
}

export default function ConnectionCredentialRotation({
	catalogEntry,
	currentAuthMode,
	isUpdating,
	onRotate,
}: ConnectionCredentialRotationProps): JSX.Element | null {
	const [isOpen, setIsOpen] = useState(false);
	const [authMode, setAuthMode] = useState<ConnectorAuthModeDTO>(
		currentAuthMode ??
			catalogEntry?.authRecipes[0]?.mode ??
			ConnectorAuthModeDTO.api_app_key,
	);
	const [credentials, setCredentials] = useState<Record<string, string>>({});

	const recipe = useMemo(() => {
		if (!catalogEntry) {
			return undefined;
		}
		return (
			catalogEntry.authRecipes.find((item) => item.mode === authMode) ??
			catalogEntry.authRecipes[0]
		);
	}, [catalogEntry, authMode]);

	if (!catalogEntry || !recipe) {
		return null;
	}

	const canSave =
		areRequiredCredentialsFilled(recipe.fields, credentials) && !isUpdating;

	const handleSubmit = async (): Promise<void> => {
		if (!canSave) {
			return;
		}
		const ok = await onRotate(
			recipe.mode,
			collectTrimmedCredentials(recipe.fields, credentials),
		);
		if (ok) {
			setCredentials({});
			setIsOpen(false);
		}
	};

	if (!isOpen) {
		return (
			<Button
				size="sm"
				variant="outlined"
				color="secondary"
				prefix={<KeyRound size={13} />}
				testId="rotate-credentials-toggle"
				onClick={(): void => {
					setAuthMode(
						currentAuthMode ??
							catalogEntry.authRecipes[0]?.mode ??
							ConnectorAuthModeDTO.api_app_key,
					);
					setCredentials({});
					setIsOpen(true);
				}}
			>
				Rotate credentials
			</Button>
		);
	}

	return (
		<div className={styles.panel} data-testid="rotate-credentials-panel">
			<div className={styles.header}>
				<Typography
					as="span"
					variant="label"
					size="base"
					weight="medium"
					color="main"
					textOverflow="wrap"
				>
					Rotate credentials
				</Typography>
				<Typography
					as="span"
					variant="paragraph"
					size="base"
					weight="regular"
					color="tertiary"
					textOverflow="wrap"
				>
					New credentials are verified against the upstream server before replacing
					the active key.
				</Typography>
			</div>

			<CredentialFieldsSection
				authRecipes={catalogEntry.authRecipes}
				selectedAuthMode={authMode}
				credentials={credentials}
				disabled={isUpdating}
				idPrefix="rotate-cred"
				testIdPrefix="rotate-cred"
				onAuthModeChange={(nextMode): void => {
					setAuthMode(nextMode);
					setCredentials({});
				}}
				onCredentialChange={(fieldName, value): void => {
					setCredentials((prev) => ({ ...prev, [fieldName]: value }));
				}}
			/>

			<div className={styles.actions}>
				<Button
					size="sm"
					variant="outlined"
					color="secondary"
					disabled={isUpdating}
					disabledTooltip="Saving rotated credentials"
					testId="rotate-credentials-cancel"
					onClick={(): void => {
						setCredentials({});
						setIsOpen(false);
					}}
				>
					Cancel
				</Button>
				<Button
					size="sm"
					variant="solid"
					color="primary"
					loading={isUpdating}
					disabled={!canSave}
					disabledTooltip="Enter all required credentials to verify and save"
					testId="rotate-credentials-submit"
					onClick={(): void => {
						void handleSubmit();
					}}
				>
					Verify &amp; Save
				</Button>
			</div>
		</div>
	);
}
