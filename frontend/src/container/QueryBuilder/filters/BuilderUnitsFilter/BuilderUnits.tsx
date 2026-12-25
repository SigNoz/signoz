import { Combobox, ComboboxItemKind } from '@signozhq/ui/combobox';
import cx from 'classnames';
import Space from 'periscope/components/Space/Space';
import { Typography } from '@signozhq/ui/typography';
import { getCategorySelectOptionByName } from 'constants/formats/alertFormatCategories';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { usePopupContainer } from 'utils/selectPopupContainer';

import { categoryToSupport } from './config';
import { selectStyles } from './styles';
import { IBuilderUnitsFilterProps } from './types';

function BuilderUnitsFilter({
	onChange,
	yAxisUnit,
	className,
	labelClassName,
}: IBuilderUnitsFilterProps): JSX.Element {
	const container = usePopupContainer();
	const { currentQuery, handleOnUnitsChange } = useQueryBuilder();

	const selectedValue = yAxisUnit || currentQuery?.unit;

	const allOptions = categoryToSupport.map((category) => ({
		type: ComboboxItemKind.Group,
		label: category,
		value: category,
		items: getCategorySelectOptionByName(category).map((option) => ({
			type: ComboboxItemKind.Item,
			...option,
		})),
	}));

	const onChangeHandler = (next: string | undefined): void => {
		const value = next ?? '';
		if (onChange) {
			onChange(value);
		}

		handleOnUnitsChange(value);
	};

	return (
		<Space
			className={cx('builder-units-filter', className)}
			data-testid="builder-units-filter"
		>
			<span
				className={cx('builder-units-filter-label', labelClassName)}
				data-testid="builder-units-filter-label"
			>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					Y-axis unit
				</Typography>
			</span>
			<div style={selectStyles}>
				<Combobox
					aria-label="Y-axis unit"
					placeholder="Select unit"
					searchInputProps={{ placeholder: 'Search units' }}
					items={allOptions}
					value={selectedValue ?? ''}
					onChange={onChangeHandler}
					allowClear
					container={container}
				/>
			</div>
		</Space>
	);
}

export { BuilderUnitsFilter };
