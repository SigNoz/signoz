import { type FieldPathByValue, useController } from 'react-hook-form';
import { CircleHelp } from '@signozhq/icons';
import { Checkbox } from '@signozhq/ui/checkbox';
import { Tooltip } from '@signozhq/ui/tooltip';

import type { FormValues } from '../../CreateEdit.utils';

type CheckboxFieldName = FieldPathByValue<FormValues, boolean | undefined>;

interface FormCheckboxProps {
	name: CheckboxFieldName;
	id: string;
	label: string;
	tooltip: string;
	testId?: string;
}

function FormCheckbox({
	name,
	id,
	label,
	tooltip,
	testId,
}: FormCheckboxProps): JSX.Element {
	const { field } = useController<FormValues, CheckboxFieldName>({ name });

	return (
		<div className="authn-provider__checkbox-row">
			<Checkbox
				color="primary"
				id={id}
				testId={testId}
				value={field.value ?? false}
				onChange={field.onChange}
			>
				{label}
			</Checkbox>
			<Tooltip title={tooltip}>
				<CircleHelp size={14} color="var(--l3-foreground)" cursor="help" />
			</Tooltip>
		</div>
	);
}

export default FormCheckbox;
