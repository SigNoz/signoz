import { useTranslation } from 'react-i18next';
import cx from 'classnames';
import Space from 'periscope/components/Space/Space';
import { Search, Trash2 } from '@signozhq/icons';
import { Input, Spin, Card, Select } from 'antd';
import { Typography } from '@signozhq/ui/typography';
import { useIsDarkMode } from 'hooks/useDarkMode';

import { OptionsMenuConfig } from '../types';
import styles from './AddColumnField.module.scss';

function AddColumnField({ config }: AddColumnFieldProps): JSX.Element | null {
	const { t } = useTranslation(['trace']);
	const isDarkMode = useIsDarkMode();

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
				{t('options_menu.addColumn')}
			</Typography>

			<Input.Group compact>
				<Select
					className={styles.select}
					loading={config.isFetching}
					size="small"
					mode="multiple"
					placeholder="Search"
					options={config.options}
					value={[]}
					onSelect={config.onSelect}
					onSearch={config.onSearch}
					onFocus={config.onFocus}
					onBlur={config.onBlur}
					notFoundContent={config.isFetching ? <Spin size="small" /> : null}
				/>
				<Card
					className={cx(styles.searchIcon, { [styles.searchIconDark]: isDarkMode })}
				>
					<Search size="md" />
				</Card>
			</Input.Group>

			{config.value?.map(({ name }) => (
				<Space className={styles.item} direction="horizontal" key={name}>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						{name}
					</Typography>
					<Trash2
						className={styles.deleteIcon}
						size="md"
						onClick={(): void => config.onRemove(name)}
					/>
				</Space>
			))}
		</Space>
	);
}

interface AddColumnFieldProps {
	config: OptionsMenuConfig['addColumn'];
}

export default AddColumnField;
