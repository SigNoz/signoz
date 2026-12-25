import { ReactNode, useMemo } from 'react';
import {
	Select,
	SelectItemKind,
	type SelectItemType,
} from '@signozhq/ui/select';

export interface SelectOption<T extends string = string> {
	label: ReactNode;
	value: T;
	/** What the closed select shows when `label` is not plain text. */
	displayValue?: string;
	testId?: string;
}

interface OptionSelectProps<T extends string> {
	options: SelectOption<T>[];
	value: string | null;
	onChange: (value: T) => void;
	ariaLabel: string;
	placeholder: string;
	width?: number | string;
	disabled?: boolean;
	disabledTooltip?: ReactNode;
	testId?: string;
}

function OptionSelect<T extends string>({
	options,
	value,
	onChange,
	ariaLabel,
	placeholder,
	width,
	disabled = false,
	disabledTooltip,
	testId,
}: OptionSelectProps<T>): JSX.Element {
	const items = useMemo<SelectItemType[]>(
		() => options.map((option) => ({ ...option, type: SelectItemKind.Item })),
		[options],
	);

	return (
		<Select
			nullable
			items={items}
			value={value}
			onChange={(nextValue): void => {
				const picked = options.find((option) => option.value === nextValue);
				if (picked) {
					onChange(picked.value);
				}
			}}
			aria-label={ariaLabel}
			placeholder={placeholder}
			width={width}
			disabled={disabled}
			disabledTooltip={disabledTooltip}
			testId={testId}
		/>
	);
}

export default OptionSelect;
