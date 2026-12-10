import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { Typography } from '@signozhq/ui/typography';
import { PANEL_TYPES, PanelDisplay } from 'constants/queryBuilder';

import styles from './PanelTypeToggle.module.scss';

const PANEL_TYPE_OPTIONS = [
	{ label: PanelDisplay.TIME_SERIES, value: PANEL_TYPES.TIME_SERIES },
	{ label: PanelDisplay.VALUE, value: PANEL_TYPES.VALUE },
	{ label: PanelDisplay.TABLE, value: PANEL_TYPES.TABLE },
];

interface PanelTypeToggleProps {
	value: PANEL_TYPES;
	onChange: (panelType: PANEL_TYPES) => void;
}

function PanelTypeToggle({
	value,
	onChange,
}: PanelTypeToggleProps): JSX.Element {
	const handleChange = (next: string): void => {
		// Clicking the active item deselects it and reports ''.
		if (next) {
			onChange(next as PANEL_TYPES);
		}
	};

	return (
		<div className={styles.container}>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				as="span"
				textOverflow="wrap"
			>
				Evaluate as
			</Typography>
			<ToggleGroup
				variant="outlined"
				color="secondary"
				type="single"
				size="sm"
				value={value}
				onChange={handleChange}
				items={PANEL_TYPE_OPTIONS}
				testId="alert-panel-type-toggle"
			/>
		</div>
	);
}

export default PanelTypeToggle;
