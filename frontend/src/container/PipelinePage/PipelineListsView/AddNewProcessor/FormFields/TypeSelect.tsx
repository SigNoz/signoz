import { useTranslation } from 'react-i18next';
import { SelectField, SelectItemKind } from '@signozhq/ui/select';

import { processorTypes } from '../config';
import PipelineIndexIcon from '../PipelineIndexIcon';
import styles from '../AddNewProcessor.module.scss';

function TypeSelect({ onChange, value }: TypeSelectProps): JSX.Element {
	const { t } = useTranslation('pipeline');

	return (
		<div className={styles.processorTypeWrapper}>
			<PipelineIndexIcon>1</PipelineIndexIcon>
			<SelectField
				label={t('processor_type')}
				placeholder=""
				width="12.5rem"
				items={processorTypes.map(({ value: type, label }) => ({
					type: SelectItemKind.Item,
					value: type,
					label,
				}))}
				value={value}
				onChange={(type: string | undefined): void => {
					if (type) {
						onChange(type);
					}
				}}
				testId="processor-type-select"
			/>
		</div>
	);
}

interface TypeSelectProps {
	onChange: (value: string) => void;
	value: string;
}
export default TypeSelect;
