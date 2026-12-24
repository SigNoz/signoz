import { useCallback } from 'react';
import Space from 'periscope/components/Space/Space';
import { useTranslation } from 'react-i18next';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { Typography } from '@signozhq/ui/typography';

import { LogViewMode, OptionsMenuConfig } from '../types';
import styles from './FormatField.module.scss';

function FormatField({ config }: FormatFieldProps): JSX.Element | null {
	const { t } = useTranslation(['trace']);

	const onChange = useCallback(
		(value: string) => {
			if (!config) {
				return;
			}

			config.onChange(value as LogViewMode);
		},
		[config],
	);

	if (!config) {
		return null;
	}

	return (
		<Space className={styles.wrapper} direction="vertical">
			<Typography
				variant="paragraph"
				size="small"
				weight="regular"
				color="inherit"
				as="span"
				textOverflow="wrap"
			>
				{t('options_menu.format')}
			</Typography>
			<ToggleGroup
				variant="outlined"
				color="secondary"
				type="single"
				size="sm"
				value={config.value}
				onChange={onChange}
				items={[
					{ value: 'raw', label: t('options_menu.raw') },
					{ value: 'list', label: t('options_menu.default') },
					{ value: 'table', label: t('options_menu.column') },
				]}
			/>
		</Space>
	);
}

interface FormatFieldProps {
	config: OptionsMenuConfig['format'];
}

export default FormatField;
