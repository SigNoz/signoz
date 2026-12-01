import { ArrowLeftToLine, ArrowRightToLine } from '@signozhq/icons';
import {
	ToggleGroup,
	type ToggleGroupItemProps,
} from '@signozhq/ui/toggle-group';
import { DashboardtypesAxisSideDTO } from 'api/generated/services/sigNoz.schemas';

import ConfigInlineField from '../../controls/ConfigInlineField/ConfigInlineField';

const AXIS_SIDE_ITEMS: ToggleGroupItemProps[] = [
	{
		value: DashboardtypesAxisSideDTO.left,
		label: 'Left',
		prefix: <ArrowLeftToLine size={14} />,
	},
	{
		value: DashboardtypesAxisSideDTO.right,
		label: 'Right',
		prefix: <ArrowRightToLine size={14} />,
	},
];

interface AxisSideFieldProps {
	/** Names the group; each button is `${testId}-button-${side}`. */
	testId: string;
	value: DashboardtypesAxisSideDTO | undefined;
	onChange: (side: DashboardtypesAxisSideDTO) => void;
}

/** Which plot edge the axis is drawn on; unset reads as left. */
function AxisSideField({
	testId,
	value,
	onChange,
}: AxisSideFieldProps): JSX.Element {
	return (
		<ConfigInlineField label="Side">
			<ToggleGroup
				type="single"
				variant="outlined"
				color="secondary"
				size="md"
				width="100%"
				aria-label="Axis side"
				testId={testId}
				value={value ?? DashboardtypesAxisSideDTO.left}
				items={AXIS_SIDE_ITEMS}
				// The buttons' values are the enum's members; ToggleGroup reports them as strings.
				onChange={(side): void => onChange(side as DashboardtypesAxisSideDTO)}
			/>
		</ConfigInlineField>
	);
}

export default AxisSideField;
