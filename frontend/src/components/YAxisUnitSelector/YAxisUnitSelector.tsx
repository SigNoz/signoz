import { ReactNode, useMemo } from 'react';
import { SolidAlertTriangle } from '@signozhq/icons';
import { Combobox, type ComboboxItemType } from '@signozhq/ui/combobox';
import { Tooltip } from '@signozhq/ui/tooltip';
import cx from 'classnames';

import { UniversalYAxisUnitMappings } from './constants';
import { UniversalYAxisUnit, YAxisUnitSelectorProps } from './types';
import {
	getUniversalNameFromMetricUnit,
	getYAxisCategories,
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
					searchMetadata: Array.from(
						UniversalYAxisUnitMappings[unit.id as UniversalYAxisUnit] ?? [],
					).join(' '),
				})),
			})),
		[categoriesOverride, source],
	);

	return (
		<div
			className={cx('y-axis-unit-selector-component', containerClassName, {
				'warning-state': incompatibleUnitMessage,
			})}
		>
			<Combobox
				items={items}
				value={universalUnit ?? ''}
				onChange={(unit): void => onChange(unit as UniversalYAxisUnit)}
				placeholder={placeholder}
				searchInputProps={{ placeholder: 'Search units' }}
				testId={dataTestId}
				allowClear
				displayValue={(item): ReactNode =>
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
					)
				}
			/>
		</div>
	);
}

export default YAxisUnitSelector;
