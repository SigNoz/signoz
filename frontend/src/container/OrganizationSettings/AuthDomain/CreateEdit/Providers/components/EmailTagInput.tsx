import { useState } from 'react';
import TagsInput from 'components/TagsInput/TagsInput';

import { validateEmail } from '../validators';

const TAG_SEPARATORS = /[,\s]+/;

interface EmailTagInputProps {
	id: string;
	label: string;
	labelTooltip?: string;
	value?: string[];
	onChange: (value: string[]) => void;
	placeholder?: string;
	testId?: string;
}

function EmailTagInput({
	id,
	label,
	labelTooltip,
	value = [],
	onChange,
	placeholder = 'Type an email and press Enter',
	testId,
}: EmailTagInputProps): JSX.Element {
	const [validationError, setValidationError] = useState('');

	return (
		<TagsInput
			id={id}
			label={label}
			labelTooltip={labelTooltip}
			error={validationError}
			separators={TAG_SEPARATORS}
			validate={validateEmail}
			onValidationError={setValidationError}
			allowClear
			value={value}
			onChange={onChange}
			placeholder={placeholder}
			testId={testId}
		/>
	);
}

export default EmailTagInput;
