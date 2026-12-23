import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { InputField } from '@signozhq/ui/input';

import { PipelineFieldProps, PipelineFormValues } from '../types';

function DescriptionTextArea({ fieldData }: PipelineFieldProps): JSX.Element {
	const { t } = useTranslation('pipeline');
	const { control } = useFormContext<PipelineFormValues>();

	return (
		<Controller
			control={control}
			name="description"
			render={({ field }): JSX.Element => (
				<InputField.TextArea
					enterKeyHint="enter"
					{...field}
					value={field.value ?? ''}
					label={fieldData.fieldName}
					rows={3}
					placeholder={t(fieldData.placeholder)}
				/>
			)}
		/>
	);
}

export default DescriptionTextArea;
