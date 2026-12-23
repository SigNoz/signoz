import { Select, SelectItemKind } from '@signozhq/ui/select';
import { ATTRIBUTE_TYPES, PANEL_TYPES } from 'constants/queryBuilder';
import { SelectOption } from 'types/common/select';
import { usePopupContainer } from 'utils/selectPopupContainer';

interface SpaceAggregationOptionsProps {
	panelType: PANEL_TYPES | null;
	selectedValue: string | undefined;
	aggregatorAttributeType: ATTRIBUTE_TYPES | null;
	disabled: boolean;
	onSelect: (value: string) => void;
	operators: SelectOption<string, string>[];
	qbVersion?: string;
}

export default function SpaceAggregationOptions({
	panelType,
	selectedValue,
	aggregatorAttributeType = ATTRIBUTE_TYPES.GAUGE,
	disabled,
	onSelect,
	operators,
	qbVersion,
}: SpaceAggregationOptionsProps): JSX.Element {
	const container = usePopupContainer();
	const labelSuffix =
		panelType !== PANEL_TYPES.VALUE && qbVersion === 'v2' ? ' By' : '';

	return (
		<div
			className="spaceAggregationOptionsContainer"
			style={{ minWidth: '5.625rem' }}
			key={aggregatorAttributeType}
		>
			<Select
				aria-label="Space aggregation"
				placeholder="Select an aggregation"
				defaultValue={selectedValue}
				disabled={disabled}
				disabledTooltip={undefined}
				onChange={onSelect}
				container={container}
				items={operators.map((operator) => ({
					type: SelectItemKind.Item,
					value: operator.value,
					label: `${operator.label}${labelSuffix}`,
				}))}
			/>
		</div>
	);
}

SpaceAggregationOptions.defaultProps = {
	qbVersion: 'v2',
};
