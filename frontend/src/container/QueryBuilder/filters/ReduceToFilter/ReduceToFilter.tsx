import { memo, useEffect, useState } from 'react';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { REDUCE_TO_VALUES } from 'constants/queryBuilder';
import { MetricAggregation } from 'types/api/v5/queryRange';
// ** Types
import { ReduceOperators } from 'types/common/queryBuilder';
import { SelectOption } from 'types/common/select';
import { usePopupContainer } from 'utils/selectPopupContainer';

import { ReduceToFilterProps } from './ReduceToFilter.interfaces';

export const ReduceToFilter = memo(function ReduceToFilter({
	query,
	onChange,
}: ReduceToFilterProps): JSX.Element {
	const container = usePopupContainer();
	const [currentValue, setCurrentValue] = useState<
		SelectOption<ReduceOperators, string>
	>(REDUCE_TO_VALUES[2]);

	const handleChange = (next: string): void => {
		const newValue = REDUCE_TO_VALUES.find((option) => option.value === next);
		if (!newValue) {
			return;
		}
		setCurrentValue(newValue);
		onChange(newValue.value);
	};

	useEffect(
		() => {
			const reduceToValue =
				(query.aggregations?.[0] as MetricAggregation)?.reduceTo || query.reduceTo;

			setCurrentValue(
				REDUCE_TO_VALUES.find((option) => option.value === reduceToValue) ||
					REDUCE_TO_VALUES[2],
			);
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[(query.aggregations?.[0] as MetricAggregation)?.reduceTo, query.reduceTo],
	);

	return (
		<Select
			placeholder="Reduce to"
			items={REDUCE_TO_VALUES.map((option) => ({
				type: SelectItemKind.Item,
				value: option.value,
				label: option.label,
			}))}
			value={currentValue.value}
			testId="reduce-to"
			container={container}
			onChange={handleChange}
		/>
	);
});
