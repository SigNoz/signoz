import { Typography } from '@signozhq/ui/typography';

import ConfigSelect from '../../../../controls/ConfigSelect/ConfigSelect';

import styles from '../../ThresholdsSection.module.scss';

/** One Y axis a threshold can sit on; `PRIMARY_AXIS_ID` is the primary axis. */
export interface ThresholdAxisOption {
	value: string;
	label: string;
	unit?: string;
}

interface ThresholdAxisSelectProps {
	testId: string;
	value: string;
	options: ThresholdAxisOption[];
	onChange: (axisId: string) => void;
}

function ThresholdAxisSelect({
	testId,
	value,
	options,
	onChange,
}: ThresholdAxisSelectProps): JSX.Element {
	return (
		<div className={styles.field}>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				as="span"
				textOverflow="wrap"
			>
				Axis
			</Typography>
			<ConfigSelect
				testId={testId}
				value={value}
				items={options.map(({ value: axis, label }) => ({ value: axis, label }))}
				onChange={onChange}
			/>
		</div>
	);
}

export default ThresholdAxisSelect;
