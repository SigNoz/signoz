import { useTranslation } from 'react-i18next';
import { Select } from 'antd';

import { DEFAULT_PROCESSOR_TYPE, processorTypes } from '../config';
import PipelineIndexIcon from '../PipelineIndexIcon';
import styles from '../AddNewProcessor.module.scss';

function TypeSelect({ onChange, value }: TypeSelectProps): JSX.Element {
	const { t } = useTranslation('pipeline');

	return (
		<div className={styles.processorTypeWrapper}>
			<PipelineIndexIcon>1</PipelineIndexIcon>
			<div className={styles.processorTypeContainer}>
				<span className={styles.processorType}>{t('processor_type')}</span>
				<Select
					className={styles.select}
					onChange={(value: string | unknown): void => onChange(value)}
					value={value}
					data-testid="processor-type-select"
				>
					{processorTypes.map(({ value, label }) => (
						<Select.Option key={value + label} value={value}>
							{label}
						</Select.Option>
					))}
				</Select>
			</div>
		</div>
	);
}

TypeSelect.defaultProps = {
	value: DEFAULT_PROCESSOR_TYPE,
};

interface TypeSelectProps {
	onChange: (value: string | unknown) => void;
	value?: string;
}
export default TypeSelect;
