import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { Form } from '@signozhq/ui/form';
import { useIsBodyJsonEnabled } from 'hooks/logs/useIsBodyJsonEnabled';
import { get } from 'lodash-es';
import { ProcessorData } from 'types/api/pipeline/def';

import { getRecordIndex } from '../utils';
import { DEFAULT_PROCESSOR_TYPE, ProcessorFormValues } from './config';
import TypeSelect from './FormFields/TypeSelect';
import ProcessorForm from './ProcessorForm';
import {
	getProcessorPayload,
	resolveProcessorFields,
	withInitialValues,
} from './utils';

function ProcessorDialogForm({
	id,
	isAdd,
	selectedProcessorData,
	processors,
	onSubmit,
}: ProcessorDialogFormProps): JSX.Element {
	const isBodyJsonEnabled = useIsBodyJsonEnabled();
	const editedProcessor =
		!isAdd && selectedProcessorData && processors
			? processors[getRecordIndex(processors, selectedProcessorData, 'id')]
			: undefined;

	const [processorType, setProcessorType] = useState<string>(
		editedProcessor?.type ?? DEFAULT_PROCESSOR_TYPE,
	);
	const fields = resolveProcessorFields(processorType, isBodyJsonEnabled);

	const form = useForm<ProcessorFormValues>({
		mode: 'onChange',
		defaultValues: withInitialValues({
			fields,
			values: editedProcessor ?? {},
			selectedProcessorData,
			isAdd,
		}),
	});

	const onProcessorTypeChange = (type: string): void => {
		const nextFields = resolveProcessorFields(type, isBodyJsonEnabled);
		const nextValues = withInitialValues({
			fields: nextFields,
			values: form.getValues(),
			selectedProcessorData,
			isAdd,
		});

		form.clearErrors(
			fields.map(({ name }) => name).filter((name) => name !== 'name'),
		);
		nextFields.forEach(({ name }) => form.setValue(name, get(nextValues, name)));
		form.setValue('enable_paths', nextValues.enable_paths);
		form.setValue('path_prefix', nextValues.path_prefix);
		if (type === 'json_parser') {
			form.setValue('mapping', nextValues.mapping);
		}
		setProcessorType(type);
	};

	return (
		<FormProvider {...form}>
			<Form
				id={id}
				autoComplete="off"
				onSubmit={form.handleSubmit((values) =>
					onSubmit(processorType, getProcessorPayload(fields, values)),
				)}
			>
				<TypeSelect value={processorType} onChange={onProcessorTypeChange} />
				<ProcessorForm
					fields={fields}
					selectedProcessorData={selectedProcessorData}
				/>
			</Form>
		</FormProvider>
	);
}

ProcessorDialogForm.defaultProps = {
	selectedProcessorData: undefined,
	processors: undefined,
};

interface ProcessorDialogFormProps {
	id: string;
	isAdd: boolean;
	selectedProcessorData?: ProcessorData;
	processors?: Array<ProcessorData>;
	onSubmit: (
		processorType: string,
		values: ProcessorFormValues & { name: string },
	) => void;
}

export default ProcessorDialogForm;
