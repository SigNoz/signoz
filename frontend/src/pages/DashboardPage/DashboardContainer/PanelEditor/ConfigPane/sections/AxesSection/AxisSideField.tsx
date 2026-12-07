import { ArrowLeftToLine, ArrowRightToLine } from '@signozhq/icons';
import {
	ToggleGroup,
	type ToggleGroupItemProps,
} from '@signozhq/ui/toggle-group';
import {
	DashboardtypesAxisSideDTO,
	DashboardtypesSecondaryAxisSideDTO,
} from 'api/generated/services/sigNoz.schemas';

import ConfigInlineField from '../../controls/ConfigInlineField/ConfigInlineField';

/** The primary and secondary side enums share their values; only their defaults differ. */
type AxisSide = DashboardtypesAxisSideDTO | DashboardtypesSecondaryAxisSideDTO;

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

interface AxisSideFieldProps<T extends AxisSide> {
	/** Names the group; each button is `${testId}-button-${side}`. */
	testId: string;
	value: T | undefined;
	/** What an unset side reads as: left for the primary axis, right for a secondary one. */
	defaultSide: T;
	onChange: (side: T) => void;
}

/** Which plot edge the axis is drawn on. */
function AxisSideField<T extends AxisSide>({
	testId,
	value,
	defaultSide,
	onChange,
}: AxisSideFieldProps<T>): JSX.Element {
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
				value={value ?? defaultSide}
				items={AXIS_SIDE_ITEMS}
				// The buttons' values are the enum's members; ToggleGroup reports them as strings.
				onChange={(side): void => onChange(side as T)}
			/>
		</ConfigInlineField>
	);
}

export default AxisSideField;
