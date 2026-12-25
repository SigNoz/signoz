import { Typography } from '@signozhq/ui/typography';
import { Combobox } from '@signozhq/ui/combobox';

import { RuleMode } from '../../../types';
import styles from './LabelSelector.module.scss';

interface LabelSelectorProps {
	mode: RuleMode;
	options: string[];
	value: string[];
	onChange: (labels: string[]) => void;
	loading?: boolean;
}

function LabelSelector({
	mode,
	options,
	value,
	onChange,
	loading,
}: LabelSelectorProps): JSX.Element {
	const helpText =
		mode === 'include'
			? 'Only the selected attributes will remain queryable.'
			: 'The selected attributes will be aggregated away; all others stay queryable.';

	return (
		<div
			className={styles.fieldGroup}
			data-testid="volume-control-label-selector"
		>
			<Typography
				variant="paragraph"
				size="small"
				weight="bold"
				color="inherit"
				as="span"
				textOverflow="wrap"
			>
				Attributes
			</Typography>
			<Typography
				variant="paragraph"
				size="small"
				weight="regular"
				color="secondary"
				as="span"
				textOverflow="wrap"
			>
				{helpText}
			</Typography>
			<div className={styles.attributeSelect}>
				<Combobox
					multiple
					placeholder="Select attributes"
					searchInputProps={{ placeholder: 'Search attributes' }}
					value={value}
					onChange={onChange}
					loading={loading}
					items={options.map((key) => ({ type: 'item', label: key, value: key }))}
					width="100%"
					testId="volume-control-label-select"
				/>
			</div>
		</div>
	);
}

export default LabelSelector;
