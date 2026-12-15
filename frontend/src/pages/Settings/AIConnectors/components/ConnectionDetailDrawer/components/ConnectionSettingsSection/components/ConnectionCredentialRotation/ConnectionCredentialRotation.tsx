import { useState } from 'react';
import { KeyRound } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import type {
	CatalogEntryResponseDTO,
	ConnectorAuthModeDTO,
} from '@signozhq/noz-client';

import CredentialRotationForm from './components/CredentialRotationForm/CredentialRotationForm';

interface ConnectionCredentialRotationProps {
	catalogEntry?: CatalogEntryResponseDTO;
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

	const firstRecipe = catalogEntry?.authRecipes[0];
	if (!catalogEntry || !firstRecipe) {
		return null;
	}

	if (!isOpen) {
		return (
			<Button
				size="sm"
				variant="outlined"
				color="secondary"
				prefix={<KeyRound size={13} />}
				testId="rotate-credentials-toggle"
				onClick={(): void => setIsOpen(true)}
			>
				Rotate credentials
			</Button>
		);
	}

	return (
		<CredentialRotationForm
			authRecipes={catalogEntry.authRecipes}
			initialAuthMode={currentAuthMode ?? firstRecipe.mode}
			isUpdating={isUpdating}
			onRotate={onRotate}
			onClose={(): void => setIsOpen(false)}
		/>
	);
}
