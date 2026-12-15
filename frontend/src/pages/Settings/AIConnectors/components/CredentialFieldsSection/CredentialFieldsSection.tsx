import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { ExternalLink } from '@signozhq/icons';
import { InputField } from '@signozhq/ui/input';
import { ToggleGroupField } from '@signozhq/ui/toggle-group';
import { Typography } from '@signozhq/ui/typography';
import type { CatalogAuthRecipeResponseDTO } from '@signozhq/noz-client';

import { CREDENTIALS_DISABLED_TOOLTIP } from 'pages/Settings/AIConnectors/constants';
import type { CredentialFormValues } from 'pages/Settings/AIConnectors/types';
import {
	getAuthRecipe,
	validateCredential,
} from 'pages/Settings/AIConnectors/utils';
import styles from './CredentialFieldsSection.module.scss';

interface CredentialFieldsSectionProps {
	authRecipes: CatalogAuthRecipeResponseDTO[];
	disabled: boolean;
	testIdPrefix: string;
	docsLink?: { url: string; label: string };
}

export default function CredentialFieldsSection({
	authRecipes,
	disabled,
	testIdPrefix,
	docsLink,
}: CredentialFieldsSectionProps): JSX.Element | null {
	const { control } = useFormContext<CredentialFormValues>();
	const authMode = useWatch({ control, name: 'authMode' });
	const selectedRecipe = getAuthRecipe(authRecipes, authMode);

	if (!selectedRecipe) {
		return null;
	}

	return (
		<div className={styles.section}>
			{authRecipes.length > 1 && (
				<Controller
					control={control}
					name="authMode"
					render={({ field }): JSX.Element => (
						<ToggleGroupField
							label="Authentication method"
							type="single"
							variant="outlined"
							color="secondary"
							size="sm"
							value={field.value}
							disabled={disabled}
							disabledTooltip={CREDENTIALS_DISABLED_TOOLTIP}
							testId={`${testIdPrefix}-auth-mode-toggle`}
							items={authRecipes.map((recipe) => ({
								value: recipe.mode,
								label: recipe.label,
								testId: `${testIdPrefix}-auth-mode-${recipe.mode}`,
							}))}
							onChange={(next): void => {
								const mode = authRecipes.find((recipe) => recipe.mode === next)?.mode;
								if (mode) {
									field.onChange(mode);
								}
							}}
						/>
					)}
				/>
			)}

			{docsLink && (
				<Typography.Link
					href={docsLink.url}
					target="_blank"
					variant="paragraph"
					size="small"
					weight="regular"
					textOverflow="wrap"
					display="inline-flex"
					gap={4}
					testId={`${testIdPrefix}-docs-link`}
				>
					{docsLink.label}
					<ExternalLink size={12} />
				</Typography.Link>
			)}

			{selectedRecipe.fields.map((credentialField) => (
				<Controller
					key={`${selectedRecipe.mode}-${credentialField.name}`}
					control={control}
					name={`credentials.${credentialField.name}`}
					defaultValue=""
					shouldUnregister
					rules={{ validate: validateCredential(credentialField) }}
					render={({ field, fieldState }): JSX.Element => {
						const inputProps = {
							...field,
							label: credentialField.label,
							required: credentialField.required,
							description: credentialField.description || undefined,
							error: fieldState.error?.message,
							placeholder: `Enter ${credentialField.label}`,
							autoComplete: 'off',
							disabled,
							disabledTooltip: CREDENTIALS_DISABLED_TOOLTIP,
							testId: `${testIdPrefix}-${credentialField.name}`,
						};
						return credentialField.secret ? (
							<InputField.Password {...inputProps} />
						) : (
							<InputField {...inputProps} />
						);
					}}
				/>
			))}
		</div>
	);
}
