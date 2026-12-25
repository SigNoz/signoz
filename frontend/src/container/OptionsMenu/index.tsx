import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Settings } from '@signozhq/icons';
import { Card, Popover } from 'antd';
import Flex from 'periscope/components/Flex/Flex';
import Space from 'periscope/components/Space/Space';
import { OptionFormatTypes } from 'constants/optionsFormatTypes';

import AddColumnField from './AddColumnField';
import FormatField from './FormatField';
import MaxLinesField from './MaxLinesField';
import styles from './OptionsMenu.module.scss';
import { OptionsMenuConfig } from './types';
import useOptionsMenu from './useOptionsMenu';

interface OptionsMenuProps {
	selectedOptionFormat?: string;
	config: OptionsMenuConfig;
}

function OptionsMenu({
	selectedOptionFormat,
	config,
}: OptionsMenuProps): JSX.Element {
	const { t } = useTranslation(['trace']);

	const OptionsContent = useMemo(
		() => (
			<Space className={styles.content} direction="vertical">
				{config?.format && <FormatField config={config.format} />}
				{selectedOptionFormat === OptionFormatTypes.RAW && config?.maxLines && (
					<MaxLinesField config={config.maxLines} />
				)}
				{config?.addColumn && <AddColumnField config={config.addColumn} />}
			</Space>
		),
		[config, selectedOptionFormat],
	);

	return (
		<Card className={styles.container}>
			<Popover placement="bottom" trigger="click" content={OptionsContent}>
				<Flex align="center" gap="4px">
					{t('options_menu.options')}
					<Settings size="md" />
				</Flex>
			</Popover>
		</Card>
	);
}

export default OptionsMenu;

OptionsMenu.defaultProps = {
	selectedOptionFormat: 'raw',
};

export { useOptionsMenu };
