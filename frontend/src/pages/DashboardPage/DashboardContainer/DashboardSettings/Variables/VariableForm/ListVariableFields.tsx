import { Badge } from '@signozhq/ui/badge';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { Switch } from '@signozhq/ui/switch';
import { Typography } from '@signozhq/ui/typography';
import cx from 'classnames';
import { CustomSelect } from 'components/NewSelect';

import {
	VARIABLE_SORT_LABEL,
	VARIABLE_SORTS,
	type VariableFormModel,
} from '../variableFormModel';
import styles from './VariableForm.module.scss';

interface ListVariableFieldsProps {
	model: VariableFormModel;
	onChange: (patch: Partial<VariableFormModel>) => void;
	previewValues: (string | number)[];
	previewError: string | null;
	defaultValue: string;
	onDefaultValueChange: (value: string) => void;
	/** Whether the "ALL values" toggle applies to this type (QUERY / CUSTOM). */
	showAllOptionField: boolean;
}

/**
 * Rows shared by the list-style variables (Query / Custom / Dynamic): the value
 * preview, sort, multi-select / ALL toggles and the default-value picker.
 */
function ListVariableFields({
	model,
	onChange,
	previewValues,
	previewError,
	defaultValue,
	onDefaultValueChange,
	showAllOptionField,
}: ListVariableFieldsProps): JSX.Element {
	return (
		<>
			<div className={cx(styles.row, styles.previewSection)}>
				<span className={styles.previewLabel}>
					<Typography
						variant="code"
						size="base"
						weight="regular"
						color="primary"
						as="span"
						display="block"
						textOverflow="wrap"
					>
						Preview of Values
					</Typography>
				</span>
				<div className={styles.previewValues}>
					{previewError ? (
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="warning"
							as="span"
							textOverflow="wrap"
						>
							{previewError}
						</Typography>
					) : (
						previewValues.map((value, idx) => (
							<Badge
								textTransform="none"
								variant="solid"
								// eslint-disable-next-line react/no-array-index-key -- preview values are display-only and may contain duplicates
								key={`${value}-${idx}`}
								color="secondary"
							>
								{value.toString()}
							</Badge>
						))
					)}
				</div>
			</div>

			<div className={cx(styles.row, styles.sortSection)}>
				<div className={styles.labelContainer}>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						textOverflow="wrap"
					>
						Sort Values
					</Typography>
				</div>
				<Select
					aria-label="Sort values"
					placeholder="Select a sort order"
					width={240}
					value={model.sort}
					items={VARIABLE_SORTS.map((sort) => ({
						type: SelectItemKind.Item,
						label: VARIABLE_SORT_LABEL[sort],
						value: sort,
					}))}
					onChange={(value): void => {
						const sort = VARIABLE_SORTS.find((s) => s === value);
						if (sort) {
							onChange({ sort });
						}
					}}
					testId="variable-sort-select"
				/>
			</div>

			<div className={cx(styles.row, styles.multiSection)}>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="secondary"
					as="span"
					display="inline-block"
					width={339}
					textOverflow="wrap"
				>
					Enable multiple values to be checked
				</Typography>
				<Switch
					color="primary"
					textPlacement="right"
					value={model.multiSelect}
					onChange={(checked): void =>
						onChange({
							multiSelect: checked,
							showAllOption: checked ? model.showAllOption : false,
						})
					}
					testId="variable-multi-switch"
				/>
			</div>

			{model.multiSelect && showAllOptionField ? (
				<div className={cx(styles.row, styles.allOptionSection)}>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="span"
						display="inline-block"
						width={339}
						textOverflow="wrap"
					>
						Include an option for ALL values
					</Typography>
					<Switch
						color="primary"
						textPlacement="right"
						value={model.showAllOption}
						onChange={(checked): void => onChange({ showAllOption: checked })}
						testId="variable-all-switch"
					/>
				</div>
			) : null}

			<div className={cx(styles.row, styles.defaultValueSection)}>
				<div className={styles.labelContainer}>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						marginBottom={1}
						textOverflow="wrap"
					>
						Default Value
					</Typography>
					<Typography
						variant="paragraph"
						size="small"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
					>
						{model.type === 'QUERY'
							? 'Click Test Run Query to see the values or add custom value'
							: 'Select a value from the preview values or add custom value'}
					</Typography>
				</div>
				<CustomSelect
					className={styles.searchSelect}
					allowClear
					placeholder="Select a default value"
					value={defaultValue || undefined}
					onChange={(value): void => onDefaultValueChange(value ?? '')}
					options={previewValues.map((value) => ({
						label: value.toString(),
						value: value.toString(),
					}))}
					data-testid="variable-default-select"
				/>
			</div>
		</>
	);
}

export default ListVariableFields;
