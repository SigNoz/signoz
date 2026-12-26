import { memo } from 'react';
import { Combobox, ComboboxItemKind } from '@signozhq/ui/combobox';
import { usePopupContainer } from 'utils/selectPopupContainer';

// ** Types
import { selectStyle } from '../QueryBuilderSearchV2/config';
import { OperatorsSelectProps } from './OperatorsSelect.interfaces';

export const OperatorsSelect = memo(function OperatorsSelect({
	operators,
	value,
	onChange,
	'data-testid': testId,
}: OperatorsSelectProps): JSX.Element {
	const container = usePopupContainer();

	const handleChange = (next: string | undefined): void => {
		if (next !== undefined) {
			onChange(next);
		}
	};

	return (
		<div style={selectStyle}>
			<Combobox
				aria-label="Aggregate operator"
				placeholder="Select an operator"
				searchInputProps={{ placeholder: 'Search operators' }}
				items={operators.map((operator) => ({
					type: ComboboxItemKind.Item,
					value: operator.value,
					label: operator.label,
				}))}
				value={value}
				onChange={handleChange}
				testId={testId}
				container={container}
			/>
		</div>
	);
});
