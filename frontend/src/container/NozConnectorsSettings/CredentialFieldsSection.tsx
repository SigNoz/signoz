import { Info } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Input } from '@signozhq/ui/input';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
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
	showLeastPrivilegeGuide?: boolean;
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
	showLeastPrivilegeGuide = true,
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
					<span className={styles.label}>Authentication method</span>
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

			{showLeastPrivilegeGuide && selectedRecipe.leastPrivilegeGuide && (
				<Callout color="info" size="sm" icon={<Info />}>
					<strong>Least-privilege setup:</strong>{' '}
					{selectedRecipe.leastPrivilegeGuide}
				</Callout>
			)}

			{selectedRecipe.fields.map((field) => (
				<div key={field.name} className={styles.field}>
					<label className={styles.label} htmlFor={`${idPrefix}-${field.name}`}>
						{`${field.label}${field.required ? ' *' : ''}`}
					</label>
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
						<span className={styles.hint}>{field.description}</span>
					)}
				</div>
			))}
		</div>
	);
}
