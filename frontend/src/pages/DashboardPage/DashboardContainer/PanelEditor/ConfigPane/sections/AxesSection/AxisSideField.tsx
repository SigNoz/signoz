import { useCallback } from 'react';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import type {
	DashboardtypesAxisSideDTO,
	DashboardtypesSecondaryAxisSideDTO,
} from 'api/generated/services/sigNoz.schemas';

import ConfigInlineField from '../../controls/ConfigInlineField/ConfigInlineField';

/** The primary and secondary side enums share their values; only their defaults differ. */
type AxisSide = DashboardtypesAxisSideDTO | DashboardtypesSecondaryAxisSideDTO;

export interface AxisSideItem<T extends AxisSide> {
	value: T;
	label: string;
}

interface AxisSideFieldProps<T extends AxisSide> {
	/** Names the group; each button is `${testId}-button-${side}`. */
	testId: string;
	value: T | undefined;
	items: AxisSideItem<T>[];
	/** What an unset side reads as: left for the primary axis, right for a secondary one. */
	defaultSide: T;
	onChange: (side: T) => void;
}

/** Which plot edge the axis is drawn on. */
function AxisSideField<T extends AxisSide>({
	testId,
	value,
	items,
	defaultSide,
	onChange,
}: AxisSideFieldProps<T>): JSX.Element {
	const handleChange = useCallback(
		(next: string): void => {
			const picked = items.find((item) => item.value === next);
			if (picked) {
				onChange(picked.value);
			}
		},
		[items, onChange],
	);

	return (
		<ConfigInlineField label="Side">
			<ToggleGroup
				type="single"
				variant="outlined"
				color="secondary"
				size="sm"
				width="100%"
				aria-label="Axis side"
				testId={testId}
				value={value ?? defaultSide}
				items={items}
				onChange={handleChange}
			/>
		</ConfigInlineField>
	);
}

export default AxisSideField;
