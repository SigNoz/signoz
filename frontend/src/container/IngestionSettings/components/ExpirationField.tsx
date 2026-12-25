import { useCallback } from 'react';
import { type UseFormReturn } from 'react-hook-form';
import { Field } from '@signozhq/ui/field';
import DayjsDatePicker from 'components/DayjsDatePicker/DayjsDatePicker';
import type { Dayjs } from 'dayjs';

import type { KeyFormValues } from '../types';
import { disabledDate } from '../utils';

interface ExpirationFieldProps {
	form: UseFormReturn<KeyFormValues>;
}

function ExpirationField({
	form: { register, setValue, watch, formState },
}: ExpirationFieldProps): JSX.Element {
	const value = watch('expiresAt');
	register('expiresAt', { required: 'Please enter Expiration' });

	const handleChange = useCallback(
		(date: Dayjs | null): void =>
			setValue('expiresAt', date, { shouldValidate: true }),
		[setValue],
	);

	return (
		<Field
			label="Expiration"
			required
			error={formState.errors.expiresAt?.message}
			testId="ingestion-key-expiration-field"
		>
			<DayjsDatePicker
				nullable
				placeholder="Select date"
				value={value}
				onChange={handleChange}
				disabledDate={disabledDate}
				testId="ingestion-key-expiration"
			/>
		</Field>
	);
}

export default ExpirationField;
