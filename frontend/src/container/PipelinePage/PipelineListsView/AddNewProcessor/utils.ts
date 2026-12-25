import { cloneDeep, get, set } from 'lodash-es';
import { ProcessorData } from 'types/api/pipeline/def';

import {
	processorFields,
	ProcessorFormField,
	ProcessorFormValues,
} from './config';

const BODY_PARSE_FROM = 'body';
const JSON_BODY_PARSE_FROM = 'body.message';

// With use_json_body the collector normalizes every body into a map before user
// operators run, so a parser pointed at `body` gets a map it cannot read and
// silently extracts nothing. The log text lives at body.message.
export function resolveProcessorFields(
	processorType: string,
	isBodyJsonEnabled: boolean,
): Array<ProcessorFormField> {
	const fields = processorFields[processorType] ?? [];

	if (!isBodyJsonEnabled) {
		return fields;
	}

	return fields.map((field) =>
		field.name === 'parse_from' && field.initialValue === BODY_PARSE_FROM
			? { ...field, initialValue: JSON_BODY_PARSE_FROM }
			: field,
	);
}

function isFieldShown(
	field: ProcessorFormField,
	values: ProcessorFormValues,
): boolean {
	return !field.shouldRender || field.shouldRender(values);
}

function hasMapping(processor?: ProcessorData): boolean {
	return Object.keys(processor?.mapping ?? {}).length > 0;
}

interface InitialValuesOptions {
	fields: Array<ProcessorFormField>;
	values: ProcessorFormValues;
	selectedProcessorData?: ProcessorData;
	isAdd: boolean;
}

export function withInitialValues({
	fields,
	values,
	selectedProcessorData,
	isAdd,
}: InitialValuesOptions): ProcessorFormValues {
	const next = cloneDeep(values);
	const setInitialValue = (name: string, initialValue: unknown): void => {
		if (get(next, name) === undefined) {
			set(next, name, initialValue);
		}
	};

	fields.forEach((field) => {
		if (field.name === 'enable_flattening') {
			setInitialValue(
				field.name,
				selectedProcessorData?.enable_flattening ?? field.initialValue,
			);
			setInitialValue(
				'enable_paths',
				isAdd ? true : selectedProcessorData?.enable_paths,
			);
			setInitialValue('path_prefix', selectedProcessorData?.path_prefix);
			next.mapping = hasMapping(selectedProcessorData)
				? (next.mapping ?? selectedProcessorData?.mapping)
				: undefined;
		} else if (isFieldShown(field, next)) {
			setInitialValue(field.name, field.initialValue);
		}
	});

	return next;
}

export function getProcessorPayload(
	fields: Array<ProcessorFormField>,
	values: ProcessorFormValues,
): ProcessorFormValues & { name: string } {
	const payload: ProcessorFormValues & { name: string } = {
		name: values.name ?? '',
	};

	fields
		.filter((field) => isFieldShown(field, values))
		.forEach((field) => set(payload, field.name, get(values, field.name)));

	if (payload.enable_flattening) {
		payload.enable_paths = values.enable_paths;
		if (values.enable_paths) {
			payload.path_prefix = values.path_prefix;
		}
		if (values.mapping) {
			payload.mapping = values.mapping;
		}
	}

	return payload;
}
