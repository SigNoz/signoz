import { ChangeEventHandler, useState } from 'react';
import { InputField } from '@signozhq/ui/input';

interface CSVInputProps {
	label: string;
	value?: string[];
	onChange: (value: string[]) => void;
	placeholder: string;
	error?: string;
}

function CSVInput({
	label,
	value,
	onChange,
	placeholder,
	error,
}: CSVInputProps): JSX.Element {
	const [inputValue, setInputValue] = useState((value || []).join(', '));

	const onInputChange: ChangeEventHandler<HTMLInputElement> = (e) => {
		const newValue = e.target.value;
		setInputValue(newValue);
		onChange(newValue.split(',').map((v) => v.trim()));
	};

	return (
		<InputField
			label={label}
			placeholder={placeholder}
			value={inputValue}
			onChange={onInputChange}
			error={error}
		/>
	);
}

CSVInput.defaultProps = {
	value: undefined,
	error: undefined,
};

export default CSVInput;
