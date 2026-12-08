import { ExternalLink } from '@signozhq/icons';
import { Input } from '@signozhq/ui/input';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { Typography } from '@signozhq/ui/typography';
import {
	ConnectorAuthModeDTO,
	type CatalogAuthRecipeDTO,
} from 'api/ai-assistant/connectors.types';

import styles from './CredentialFieldsSection.module.scss';

interface CredentialFieldsSectionProps {
	authRecipes: CatalogAuthRecipeDTO[];
	selectedAuthMode: ConnectorAuthModeDTO;
	credentials: Record<string, string>;
	disabled: boolean;
	idPrefix: string;
	testIdPrefix: string;
	docsLink?: { url: string; label: string };
	onAuthModeChange: (mode: ConnectorAuthModeDTO) => void;
	onCredentialChange: (fieldName: string, value: string) => void;
}

export default function CredentialFieldsSection({
	authRecipes,
	selectedAuthMode,
	credentials,
	disabled,
	idPrefix,
	testIdPrefix,
	docsLink,
	onAuthModeChange,
	onCredentialChange,
}: CredentialFieldsSectionProps): JSX.Element | null {
	const selectedRecipe =
		authRecipes.find((recipe) => recipe.mode === selectedAuthMode) ??
		authRecipes[0];

	if (!selectedRecipe) {
		return null;
	}

	return (
		<div className={styles.section}>
			{authRecipes.length > 1 && (
				<div className={styles.field}>
					<Typography
						as="span"
						variant="label"
						size="base"
						weight="medium"
						color="main"
						textOverflow="wrap"
					>
						Authentication method
					</Typography>
					<ToggleGroup
						type="single"
						variant="outlined"
						color="secondary"
						size="sm"
						value={selectedRecipe.mode}
						disabled={disabled}
						disabledTooltip="Saving connector configuration"
						testId={`${testIdPrefix}-auth-mode-toggle`}
						items={authRecipes.map((recipe) => ({
							value: recipe.mode,
							label: recipe.label,
							testId: `${testIdPrefix}-auth-mode-${recipe.mode}`,
						}))}
						onChange={(next): void => {
							if (next) {
								onAuthModeChange(next as ConnectorAuthModeDTO);
							}
						}}
					/>
				</div>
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

			{selectedRecipe.fields.map((field) => (
				<div key={field.name} className={styles.field}>
					<Typography
						as="label"
						htmlFor={`${idPrefix}-${field.name}`}
						variant="label"
						size="base"
						weight="medium"
						color="main"
						textOverflow="wrap"
					>
						{`${field.label}${field.required ? ' *' : ''}`}
					</Typography>
					{field.secret ? (
						<Input.Password
							id={`${idPrefix}-${field.name}`}
							value={credentials[field.name] ?? ''}
							placeholder={`Enter ${field.label}`}
							autoComplete="off"
							disabled={disabled}
							disabledTooltip="Saving connector configuration"
							testId={`${testIdPrefix}-${field.name}`}
							onChange={(e): void => onCredentialChange(field.name, e.target.value)}
						/>
					) : (
						<Input
							id={`${idPrefix}-${field.name}`}
							value={credentials[field.name] ?? ''}
							placeholder={`Enter ${field.label}`}
							autoComplete="off"
							disabled={disabled}
							disabledTooltip="Saving connector configuration"
							testId={`${testIdPrefix}-${field.name}`}
							onChange={(e): void => onCredentialChange(field.name, e.target.value)}
						/>
					)}
					{field.description && (
						<Typography
							as="span"
							variant="paragraph"
							size="base"
							weight="regular"
							color="tertiary"
							textOverflow="wrap"
						>
							{field.description}
						</Typography>
					)}
				</div>
			))}
		</div>
	);
}
