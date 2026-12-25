import { useTranslation } from 'react-i18next';
import { InputNumber } from 'antd';
import { Typography } from '@signozhq/ui/typography';

import { OptionsMenuConfig } from '../types';
import styles from './MaxLinesField.module.scss';

function MaxLinesField({ config }: MaxLinesFieldProps): JSX.Element | null {
	const { t } = useTranslation(['trace']);

	if (!config) {
		return null;
	}

	return (
		<div className={styles.wrapper}>
			<Typography
				variant="paragraph"
				size="small"
				weight="regular"
				color="inherit"
				as="span"
				textOverflow="wrap"
			>
				{t('options_menu.maxLines')}
			</Typography>
			<InputNumber
				className={styles.input}
				controls
				size="small"
				value={config.value}
				onChange={config.onChange}
			/>
		</div>
	);
}

interface MaxLinesFieldProps {
	config: OptionsMenuConfig['maxLines'];
}

export default MaxLinesField;
