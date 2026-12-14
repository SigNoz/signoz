import { ReactNode, useCallback, useMemo } from 'react';
import { SolidAlertTriangle } from '@signozhq/icons';
import {
	Combobox,
	type ComboboxItemType,
	type ComboboxOptionItemType,
} from '@signozhq/ui/combobox';
import { Tooltip } from '@signozhq/ui/tooltip';
import cx from 'classnames';

import { UniversalYAxisUnitMappings } from './constants';
import { YAxisUnitSelectorProps } from './types';
import {
	getUniversalNameFromMetricUnit,
	getYAxisCategories,
	isUniversalUnit,
	mapMetricUnitToUniversalUnit,
} from './utils';

import './styles.scss';

function YAxisUnitSelector({
	value,
	onChange,
	placeholder = 'Please select a unit',
	loading = false,
	'data-testid': dataTestId,
	source,
	initialValue,
	categoriesOverride,
	containerClassName,
}: YAxisUnitSelectorProps): JSX.Element {
	const universalUnit = mapMetricUnitToUniversalUnit(value);

	const incompatibleUnitMessage = useMemo(() => {
		if (!initialValue || !value || loading) {
			return '';
		}
		const initialUniversalUnit = mapMetricUnitToUniversalUnit(initialValue);
		const currentUniversalUnit = mapMetricUnitToUniversalUnit(value);
		if (initialUniversalUnit !== currentUniversalUnit) {
			const initialUniversalUnitName =
				getUniversalNameFromMetricUnit(initialValue);
			const currentUniversalUnitName = getUniversalNameFromMetricUnit(value);
			return `Unit mismatch. The metric was sent with unit ${initialUniversalUnitName}, but ${currentUniversalUnitName} is selected.`;
		}
		return '';
	}, [initialValue, value, loading]);

	const items = useMemo(
		(): ComboboxItemType[] =>
			(categoriesOverride || getYAxisCategories(source)).map((category) => ({
				type: 'group',
				value: category.name,
				label: category.name,
				items: category.units.map((unit) => ({
					type: 'item',
					value: unit.id,
					label: unit.name,
					searchMetadata: Array.from(UniversalYAxisUnitMappings[unit.id] ?? []).join(
						' ',
					),
				})),
			})),
		[categoriesOverride, source],
	);

	const handleChange = useCallback(
		(unit: string | undefined): void =>
			onChange(unit && isUniversalUnit(unit) ? unit : undefined),
		[onChange],
	);

	const renderValue = useCallback(
		(item: ComboboxOptionItemType | undefined): ReactNode =>
			item && (
				<>
					{item.label}
					{incompatibleUnitMessage && (
						<Tooltip title={incompatibleUnitMessage}>
							<span className="y-axis-unit-warning" role="img" aria-label="warning">
								<SolidAlertTriangle size="md" />
							</span>
						</Tooltip>
					)}
				</>
			),
		[incompatibleUnitMessage],
	);

	return (
		<div className={cx('y-axis-unit-selector-component', containerClassName)}>
			<Combobox
				items={items}
				value={universalUnit ?? ''}
				onChange={handleChange}
				placeholder={placeholder}
				searchInputProps={{ placeholder: 'Search units' }}
				testId={dataTestId}
				allowClear
				displayValue={renderValue}
			/>
		</div>
	);
}

export default YAxisUnitSelector;
