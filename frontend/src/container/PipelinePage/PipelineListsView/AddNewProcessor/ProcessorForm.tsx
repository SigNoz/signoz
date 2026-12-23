import {
	Controller,
	useFormContext,
	useFormState,
	useWatch,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { InputField } from '@signozhq/ui/input';
import { SelectField, SelectItemKind } from '@signozhq/ui/select';
import { get } from 'lodash-es';
import { ProcessorData } from 'types/api/pipeline/def';

import { getRequiredError } from '../formRules';
import { ProcessorFormField, ProcessorFormValues } from './config';
import CSVInput from './FormFields/CSVInput';
import JsonFlattening from './FormFields/JsonFlattening';
import { FormWrapper, PipelineIndexIcon } from './styles';

import './styles.scss';

function ProcessorFieldInput({
	fieldData,
}: Pick<ProcessorFieldProps, 'fieldData'>): JSX.Element {
	const { t } = useTranslation('pipeline');
	const form = useFormContext<ProcessorFormValues>();
	const { dirtyFields, errors } = useFormState({ control: form.control });

	const validate = (
		value: unknown,
		values: ProcessorFormValues,
	): string | undefined =>
		fieldData.rules
			? fieldData.rules.map((rule) => rule(values)).find(Boolean)
			: getRequiredError(value, fieldData.name);

	const validateDependencies = (): void => {
		const shownDependencies = (fieldData.dependencies ?? []).filter(
			(name) => get(dirtyFields, name) || get(errors, name),
		);
		if (shownDependencies.length > 0) {
			void form.trigger(shownDependencies);
		}
	};

	return (
		<Controller
			control={form.control}
			name={fieldData.name}
			rules={{ validate }}
			render={({ field, fieldState }): JSX.Element => {
				const error = fieldState.error?.message;

				if (fieldData.options) {
					return (
						<SelectField
							label={fieldData.fieldName}
							placeholder=""
							width="12.5rem"
							items={fieldData.options.map(({ value, label }) => ({
								type: SelectItemKind.Item,
								value,
								label,
							}))}
							value={typeof field.value === 'string' ? field.value : ''}
							onChange={(value: string | undefined): void => {
								if (value === undefined) {
									return;
								}
								field.onChange(value);
								fieldData.onValueChanged?.(value, form);
							}}
							onBlur={field.onBlur}
							error={error}
						/>
					);
				}

				if (Array.isArray(fieldData.initialValue)) {
					return (
						<CSVInput
							label={fieldData.fieldName}
							placeholder={t(fieldData.placeholder)}
							value={Array.isArray(field.value) ? field.value : undefined}
							onChange={field.onChange}
							error={error}
						/>
					);
				}

				return (
					<InputField
						ref={field.ref}
						label={fieldData.fieldName}
						placeholder={t(fieldData.placeholder)}
						value={typeof field.value === 'string' ? field.value : ''}
						onChange={(event): void => {
							field.onChange(event);
							validateDependencies();
						}}
						onBlur={field.onBlur}
						error={error}
					/>
				);
			}}
		/>
	);
}

function ProcessorField({
	fieldData,
	selectedProcessorData,
}: ProcessorFieldProps): JSX.Element | null {
	const { control, getValues } = useFormContext<ProcessorFormValues>();

	// Watch form values so we can evaluate shouldRender on
	// conditional fields when form values are updated.
	useWatch({ control, name: fieldData.dependencies ?? [] });

	// Do not render display elements for hidden inputs.
	if (
		fieldData.hidden ||
		(fieldData.shouldRender && !fieldData.shouldRender(getValues()))
	) {
		return null;
	}

	return (
		<div
			className={
				fieldData.compact
					? 'compact-processor-field-container'
					: 'processor-field-container'
			}
		>
			{!fieldData.compact && (
				<PipelineIndexIcon>{Number(fieldData.id) + 1}</PipelineIndexIcon>
			)}
			<FormWrapper>
				{fieldData.name === 'enable_flattening' ? (
					<JsonFlattening
						label={fieldData.fieldName}
						selectedProcessorData={selectedProcessorData}
					/>
				) : (
					<ProcessorFieldInput fieldData={fieldData} />
				)}
			</FormWrapper>
		</div>
	);
}

ProcessorField.defaultProps = {
	selectedProcessorData: undefined,
};

interface ProcessorFieldProps {
	fieldData: ProcessorFormField;
	selectedProcessorData?: ProcessorData;
}

function ProcessorForm({
	fields,
	selectedProcessorData,
}: ProcessorFormProps): JSX.Element {
	return (
		<div className="processor-form-container">
			{fields.map((fieldData) => (
				<ProcessorField
					key={fieldData.name + String(fieldData.initialValue)}
					fieldData={fieldData}
					selectedProcessorData={selectedProcessorData}
				/>
			))}
		</div>
	);
}

ProcessorForm.defaultProps = {
	selectedProcessorData: undefined,
};

interface ProcessorFormProps {
	fields: Array<ProcessorFormField>;
	selectedProcessorData?: ProcessorData;
}

export default ProcessorForm;
