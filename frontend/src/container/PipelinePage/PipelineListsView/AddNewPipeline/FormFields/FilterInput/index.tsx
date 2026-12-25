import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field } from '@signozhq/ui/field';
import { initialQueryBuilderFormValuesMap } from 'constants/queryBuilder';
import QueryBuilderSearchV2 from 'container/QueryBuilder/filters/QueryBuilderSearchV2/QueryBuilderSearchV2';
import isEqual from 'lodash-es/isEqual';
import { TagFilter } from 'types/api/queryBuilder/queryBuilderData';
import { toLegacyLogsFilter } from 'utils/fieldContext';

import { getRequiredError } from '../../../formRules';
import LogsFilterPreview from '../../../Preview/LogsFilterPreview';
import { PipelineFieldProps, PipelineFormValues } from '../../types';

import './styles.scss';

function TagFilterInput({
	value,
	onChange,
	placeholder,
}: TagFilterInputProps): JSX.Element {
	const query = { ...initialQueryBuilderFormValuesMap.logs };
	if (value) {
		query.filters = value;
	}

	const onQueryChange = (newValue: TagFilter): void => {
		const legacyValue = toLegacyLogsFilter(newValue);
		// Avoid unnecessary onChange calls
		if (!isEqual(legacyValue, query.filters)) {
			onChange(legacyValue);
		}
	};

	return (
		<QueryBuilderSearchV2
			query={query}
			onChange={onQueryChange}
			placeholder={placeholder}
			hasPopupContainer={false}
		/>
	);
}

interface TagFilterInputProps {
	onChange: (filter: TagFilter) => void;
	value: TagFilter;
	placeholder: string;
}

function TagFilterInputWithLogsResultPreview({
	value,
	onChange,
	placeholder,
}: TagFilterInputProps): JSX.Element {
	return (
		<>
			<TagFilterInput
				placeholder={placeholder}
				value={value}
				onChange={onChange}
			/>
			<div className="pipeline-filter-input-preview-container">
				<LogsFilterPreview filter={value} />
			</div>
		</>
	);
}

function FilterInput({ fieldData }: PipelineFieldProps): JSX.Element {
	const { t } = useTranslation('pipeline');
	const { control } = useFormContext<PipelineFormValues>();

	return (
		<Controller
			control={control}
			name="filter"
			rules={{
				validate: (value) => getRequiredError(value, fieldData.fieldName),
			}}
			render={({ field, fieldState }): JSX.Element => (
				<Field.Group label={fieldData.fieldName} error={fieldState.error?.message}>
					<TagFilterInputWithLogsResultPreview
						placeholder={t(fieldData.placeholder)}
						value={field.value}
						onChange={field.onChange}
					/>
				</Field.Group>
			)}
		/>
	);
}

export default FilterInput;
