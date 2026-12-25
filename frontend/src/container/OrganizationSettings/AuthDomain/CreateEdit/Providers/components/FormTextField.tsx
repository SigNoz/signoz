import type { ChangeEvent } from 'react';
import { type FieldPathByValue, useController } from 'react-hook-form';
import { Input, InputField } from '@signozhq/ui/input';
import { Typography } from '@signozhq/ui/typography';

import type { FormValues } from '../../CreateEdit.utils';
import type { TextValidator } from '../validators';

import styles from './FormTextField.module.scss';

export type TextFieldName = FieldPathByValue<FormValues, string | undefined>;

interface TextControl {
	value: string;
	onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
	error?: string;
}

/**
 * Controlled, never `register()`: a registered input stores `''` as soon as it mounts, and a
 * field the user never touched has to stay out of the payload.
 */
function useTextControl(
	name: TextFieldName,
	validate?: TextValidator,
): TextControl {
	const { field, fieldState } = useController<FormValues, TextFieldName>({
		name,
		rules: { validate },
	});

	return {
		value: field.value ?? '',
		onChange: field.onChange,
		error: fieldState.error?.message,
	};
}

interface FormTextFieldProps {
	name: TextFieldName;
	id: string;
	label: string;
	labelTooltip?: string;
	placeholder?: string;
	validate?: TextValidator;
	disabled?: boolean;
	testId?: string;
	/** Renders a textarea with this many rows. */
	rows?: number;
}

export function FormTextField({
	name,
	validate,
	disabled = false,
	rows,
	...rest
}: FormTextFieldProps): JSX.Element {
	const control = useTextControl(name, validate);

	if (rows) {
		return (
			<InputField.TextArea
				enterKeyHint="enter"
				{...rest}
				{...control}
				rows={rows}
				aria-required={!!validate}
				disabled={disabled}
				disabledTooltip={undefined}
			/>
		);
	}

	return (
		<InputField
			{...rest}
			{...control}
			aria-required={!!validate}
			disabled={disabled}
			disabledTooltip={undefined}
		/>
	);
}

interface FormRowInputProps {
	name: TextFieldName;
	placeholder: string;
	validate: TextValidator;
	testId?: string;
}

/** An input in a row of a list, named by its placeholder instead of a label. */
export function FormRowInput({
	name,
	placeholder,
	validate,
	testId,
}: FormRowInputProps): JSX.Element {
	const { value, onChange, error } = useTextControl(name, validate);

	return (
		<div className={styles.row}>
			<Input
				value={value}
				onChange={onChange}
				placeholder={placeholder}
				status={error ? 'danger' : undefined}
				aria-required
				testId={testId}
			/>
			<RowError error={error} />
		</div>
	);
}

export function RowError({ error }: { error?: string }): JSX.Element | null {
	return error ? (
		<div role="alert">
			<Typography
				variant="paragraph"
				size="small"
				weight="regular"
				color="danger"
				as="span"
				textOverflow="wrap"
			>
				{error}
			</Typography>
		</div>
	) : null;
}
