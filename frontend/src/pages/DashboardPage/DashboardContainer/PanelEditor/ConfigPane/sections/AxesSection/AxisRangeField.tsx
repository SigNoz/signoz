import { type ReactNode, useCallback } from 'react';

import ConfigInlineField from '../../controls/ConfigInlineField/ConfigInlineField';
import ConfigRangeInput from '../../controls/ConfigRangeInput/ConfigRangeInput';
import { isRangeInverted } from '../../controls/ConfigRangeInput/utils';
import { RANGE_HELP, RANGE_INVERTED_ERROR } from './options';

export interface AxisBounds {
	softMin?: number | null;
	softMax?: number | null;
}

interface AxisRangeFieldProps {
	/** Prefix for the `-soft-min` / `-soft-max` test ids. */
	testIdPrefix: string;
	value: AxisBounds | undefined;
	onChange: (bounds: AxisBounds) => void;
	help?: ReactNode;
	helpTestId?: string;
}

/** Soft min/max bounds, flagged when min is above max. */
function AxisRangeField({
	testIdPrefix,
	value,
	onChange,
	help = RANGE_HELP,
	helpTestId,
}: AxisRangeFieldProps): JSX.Element {
	const handleMinChange = useCallback(
		(softMin: AxisBounds['softMin']): void => onChange({ softMin }),
		[onChange],
	);
	const handleMaxChange = useCallback(
		(softMax: AxisBounds['softMax']): void => onChange({ softMax }),
		[onChange],
	);

	return (
		<ConfigInlineField
			label="Range"
			help={help}
			helpTestId={helpTestId}
			error={
				isRangeInverted(value?.softMin, value?.softMax)
					? RANGE_INVERTED_ERROR
					: undefined
			}
		>
			<ConfigRangeInput
				minTestId={`${testIdPrefix}-soft-min`}
				maxTestId={`${testIdPrefix}-soft-max`}
				min={value?.softMin}
				max={value?.softMax}
				onChangeMin={handleMinChange}
				onChangeMax={handleMaxChange}
			/>
		</ConfigInlineField>
	);
}

export default AxisRangeField;
