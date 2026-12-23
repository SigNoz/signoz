import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { InputField } from '@signozhq/ui/input';

import { getRequiredError } from '../../formRules';
import { PipelineFieldProps, PipelineFormValues } from '../types';

function NameInput({ fieldData }: PipelineFieldProps): JSX.Element {
	const { t } = useTranslation('pipeline');
	const { control } = useFormContext<PipelineFormValues>();

	return (
		<Controller
			control={control}
			name="name"
			rules={{
				validate: (value) => getRequiredError(value, fieldData.fieldName),
			}}
			render={({ field, fieldState }): JSX.Element => (
				<InputField
					{...field}
					value={field.value ?? ''}
					label={fieldData.fieldName}
					placeholder={t(fieldData.placeholder)}
					error={fieldState.error?.message}
				/>
			)}
		/>
	);
}

export default NameInput;
