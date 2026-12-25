import { keepPreviousData } from '@tanstack/react-query';
import { memo, useCallback, useMemo, useState } from 'react';
import {
	Combobox,
	ComboboxItemKind,
	type ComboboxItemType,
} from '@signozhq/ui/combobox';
// ** Constants
import { idDivider } from 'constants/queryBuilder';
import { DEBOUNCE_DELAY } from 'constants/queryBuilderFilterConfig';
import { useFieldKeysSuggestion } from 'hooks/querySuggestions/useFieldKeysSuggestion';
import { useCommitTypedText } from 'hooks/useCommitTypedText';
import useDebounce from 'hooks/useDebounce';
import { chooseAutocompleteFromCustomValue } from 'lib/newQueryBuilder/chooseAutocompleteFromCustomValue';
// ** Components
// ** Helpers
import { isEqual, uniqBy, uniqWith } from 'lodash-es';
import { BaseAutocompleteData } from 'types/api/queryBuilder/queryAutocompleteResponse';
import {
	DATA_SOURCE_TO_SIGNAL,
	QUERY_SOURCE_TO_FIELD_SOURCE,
} from 'types/common/queryBuilder';
import { usePopupContainer } from 'utils/selectPopupContainer';

import { selectStyle } from '../QueryBuilderSearchV2/config';
import { getMetricNameForQuery } from '../utils';
import OptionRenderer from '../OptionRenderer/OptionRenderer';
import { GroupByFilterProps } from './GroupByFilter.interfaces';
import { toAttributeKey } from './utils';
import { useBuilderQueryType } from 'hooks/queryBuilder/useBuilderQueryType';

const toOptionValue = (item: BaseAutocompleteData): string =>
	item.id ?? item.key;

export const GroupByFilter = memo(function GroupByFilter({
	query,
	onChange,
	disabled,
	placeholder = 'Everything (no breakdown)',
}: GroupByFilterProps): JSX.Element {
	const container = usePopupContainer();
	const [searchText, setSearchText] = useState<string>('');
	const [isFocused, setIsFocused] = useState<boolean>(false);

	const debouncedValue = useDebounce(searchText, DEBOUNCE_DELAY);

	const builderQueryType = useBuilderQueryType(query);
	const { data: fieldKeys, isFetching } = useFieldKeysSuggestion(
		{
			signal: DATA_SOURCE_TO_SIGNAL[query.dataSource],
			source: QUERY_SOURCE_TO_FIELD_SOURCE[query.source ?? ''],
			metricName: getMetricNameForQuery(query),
			searchText: debouncedValue,
		},
		builderQueryType,
		{ enabled: !disabled && isFocused, placeholderData: keepPreviousData },
	);

	const attributeKeys = useMemo(
		() => (fieldKeys ?? []).map(toAttributeKey),
		[fieldKeys],
	);

	const optionsData = useMemo((): ComboboxItemType[] => {
		const selectedKeys = new Set(query.groupBy.map((item) => item.key));

		const selectedItems = query.groupBy.map((item) => ({
			type: ComboboxItemKind.Item,
			label: item.key,
			value: toOptionValue(item),
		}));

		const suggestedItems = attributeKeys
			.filter((item) => !selectedKeys.has(item.key))
			.map((item) => ({
				type: ComboboxItemKind.Item,
				label: (
					<OptionRenderer
						key={item.key}
						label={item.key}
						value={item.key}
						dataType={item.dataType || ''}
						type={item.type || ''}
					/>
				),
				displayValue: item.key,
				value: toOptionValue(item),
				testId: `group-by-option-${item.key}`,
			}));

		return [...uniqBy(selectedItems, 'value'), ...suggestedItems];
	}, [attributeKeys, query.groupBy]);

	const handleBlur = (): void => {
		setIsFocused(false);
		setSearchText('');
	};

	const handleFocus = (): void => {
		setIsFocused(true);
	};

	const handleChange = useCallback(
		(values: string[]): void => {
			const groupByValues: BaseAutocompleteData[] = values.map((id) => {
				const currentValue = id.split(idDivider)[0];

				if (id && id.includes(idDivider)) {
					const attribute = attributeKeys.find((item) => item.id === id);
					const existAttribute = query.groupBy.find((item) => item.id === id);

					if (attribute) {
						return attribute;
					}

					if (existAttribute) {
						return existAttribute;
					}
				}

				return chooseAutocompleteFromCustomValue(attributeKeys, currentValue);
			});

			const result = uniqWith(groupByValues, isEqual);

			onChange(result);
		},
		[attributeKeys, onChange, query.groupBy],
	);

	const commitTypedKey = (text: string): void => {
		if (query.groupBy.some((item) => item.key === text)) {
			return;
		}
		const match = attributeKeys.find((item) => item.key === text);
		handleChange([
			...query.groupBy.map(toOptionValue),
			match ? toOptionValue(match) : text,
		]);
	};

	const { discard, onBlur, wrapperProps } = useCommitTypedText({
		commit: commitTypedKey,
	});

	return (
		<div
			style={selectStyle}
			{...wrapperProps}
			onFocus={(event): void => {
				wrapperProps.onFocus(event);
				handleFocus();
			}}
		>
			<Combobox
				multiple
				allowCreate
				items={optionsData}
				value={query.groupBy.map(toOptionValue)}
				onChange={(values): void => {
					discard();
					handleChange(values);
				}}
				onBlur={(): void => {
					onBlur();
					handleBlur();
				}}
				placeholder={placeholder}
				searchInputProps={{
					placeholder: 'Search attributes',
					filter: false,
					loading: isFetching,
					onChange: setSearchText,
				}}
				loading={isFetching && !fieldKeys}
				disabled={disabled}
				disabledTooltip={undefined}
				testId="group-by"
				container={container}
				contentMaxWidth="32rem"
			/>
		</div>
	);
});
