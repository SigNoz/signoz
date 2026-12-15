import { FormProvider, useForm } from 'react-hook-form';
import { Button } from '@signozhq/ui/button';
import { Form } from '@signozhq/ui/form';
import { Typography } from '@signozhq/ui/typography';
import type {
	CatalogAuthRecipeResponseDTO,
	ConnectorAuthModeDTO,
} from '@signozhq/noz-client';

import CredentialFieldsSection from 'pages/Settings/AIConnectors/components/CredentialFieldsSection/CredentialFieldsSection';
import type { CredentialFormValues } from 'pages/Settings/AIConnectors/types';
import {
	collectTrimmedCredentials,
	getAuthRecipe,
} from 'pages/Settings/AIConnectors/utils';
import styles from './CredentialRotationForm.module.scss';

interface CredentialRotationFormProps {
	authRecipes: CatalogAuthRecipeResponseDTO[];
	initialAuthMode: ConnectorAuthModeDTO;
	isUpdating: boolean;
	onRotate: (
		authMode: ConnectorAuthModeDTO,
		credentials: Record<string, string>,
	) => Promise<boolean>;
	onClose: () => void;
}

export default function CredentialRotationForm({
	authRecipes,
	initialAuthMode,
	isUpdating,
	onRotate,
	onClose,
}: CredentialRotationFormProps): JSX.Element {
	const form = useForm<CredentialFormValues>({
		mode: 'onChange',
		defaultValues: { authMode: initialAuthMode, credentials: {} },
	});

	const rotate = async (values: CredentialFormValues): Promise<void> => {
		const recipe = getAuthRecipe(authRecipes, values.authMode);
		if (!recipe) {
			return;
		}
		const ok = await onRotate(
			recipe.mode,
			collectTrimmedCredentials(recipe.fields, values.credentials),
		);
		if (ok) {
			onClose();
		}
	};

	return (
		<FormProvider {...form}>
			<div className={styles.panel} data-testid="rotate-credentials-panel">
				<Form
					testId="rotate-credentials-form"
					onSubmit={(event): void => {
						void form.handleSubmit(rotate)(event);
					}}
				>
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
						authRecipes={authRecipes}
						disabled={isUpdating}
						testIdPrefix="rotate-cred"
					/>

					<div className={styles.actions}>
						<Button
							size="sm"
							variant="outlined"
							color="secondary"
							disabled={isUpdating}
							disabledTooltip="Saving rotated credentials"
							testId="rotate-credentials-cancel"
							onClick={onClose}
						>
							Cancel
						</Button>
						<Button
							type="submit"
							size="sm"
							variant="solid"
							color="primary"
							loading={isUpdating}
							disabled={!form.formState.isValid || isUpdating}
							disabledTooltip="Enter all required credentials to verify and save"
							testId="rotate-credentials-submit"
						>
							Verify &amp; Save
						</Button>
					</div>
				</Form>
			</div>
		</FormProvider>
	);
}
