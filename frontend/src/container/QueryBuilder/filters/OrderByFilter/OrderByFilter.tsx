import { keepPreviousData } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Combobox, ComboboxItemKind } from '@signozhq/ui/combobox';
import { useFieldKeysSuggestion } from 'hooks/querySuggestions/useFieldKeysSuggestion';
import { useCommitTypedText } from 'hooks/useCommitTypedText';
import { uniqBy } from 'lodash-es';
import {
	DATA_SOURCE_TO_SIGNAL,
	DataSource,
	MetricAggregateOperator,
	QUERY_SOURCE_TO_FIELD_SOURCE,
} from 'types/common/queryBuilder';
import { getParsedAggregationOptionsForOrderBy } from 'utils/aggregationConverter';
import { usePopupContainer } from 'utils/selectPopupContainer';

import { selectStyle } from '../QueryBuilderSearchV2/config';
import { getRemoveOrderFromValue } from '../QueryBuilderSearchV2/utils';
import { getMetricNameForQuery } from '../utils';
import { OrderByFilterProps } from './OrderByFilter.interfaces';
import { useOrderByFilter } from './useOrderByFilter';
import { getLabelFromValue } from './utils';
import { useBuilderQueryType } from 'hooks/queryBuilder/useBuilderQueryType';

export function OrderByFilter({
	query,
	onChange,
	isRawQuery = false,
	placeholder,
	panelType,
}: OrderByFilterProps): JSX.Element {
	const container = usePopupContainer();
	const {
		debouncedSearchText,
		selectedValue,
		generateOptions,
		createOptions,
		handleChange,
		handleSearchKeys,
	} = useOrderByFilter({ query, onChange });

	const builderQueryType = useBuilderQueryType(query);
	const { data: fieldKeys, isFetching } = useFieldKeysSuggestion(
		{
			signal: DATA_SOURCE_TO_SIGNAL[query.dataSource],
			source: QUERY_SOURCE_TO_FIELD_SOURCE[query.source ?? ''],
			metricName: getMetricNameForQuery(query),
			searchText: debouncedSearchText,
		},
		builderQueryType,
		{
			enabled: !!query.aggregateAttribute?.key || isRawQuery,
			placeholderData: keepPreviousData,
		},
	);

	// Get parsed aggregation options using createAggregation
	const parsedAggregationOptions = useMemo(
		() => getParsedAggregationOptionsForOrderBy(query, panelType),
		[query, panelType],
	);

	const optionsData = useMemo(() => {
		const keyOptions = createOptions((fieldKeys ?? []).map((key) => key.name));
		const groupByOptions = createOptions(query.groupBy.map((item) => item.key));
		const aggregationOptionsFromParsed = createOptions(
			parsedAggregationOptions.map((item) => item.key),
		);

		const options =
			query.aggregateOperator === MetricAggregateOperator.NOOP
				? keyOptions
				: [...groupByOptions, ...aggregationOptionsFromParsed];

		return uniqBy([...selectedValue, ...generateOptions(options)], 'value').map(
			(option) => ({ type: ComboboxItemKind.Item, ...option }),
		);
	}, [
		createOptions,
		fieldKeys,
		query.groupBy,
		query.aggregateOperator,
		parsedAggregationOptions,
		generateOptions,
		selectedValue,
	]);

	const isDisabledSelect =
		!query.aggregateAttribute?.key ||
		query.aggregateOperator === MetricAggregateOperator.NOOP;

	const isMetricsDataSource = query.dataSource === DataSource.METRICS;

	const changeValues = (values: string[]): void =>
		handleChange(values.map((value) => ({ label: value, value })));

	const commitTypedKey = (text: string): void => {
		const match =
			optionsData.find((option) => option.label === text) ??
			optionsData.find((option) => getRemoveOrderFromValue(option.value) === text);
		const value = match?.value ?? text;
		const [column] = getLabelFromValue([{ label: value, value }]);

		if (!getLabelFromValue(selectedValue).includes(column)) {
			changeValues([...selectedValue.map((option) => option.value), value]);
		}
	};

	const { discard, onBlur, wrapperProps } = useCommitTypedText({
		commit: commitTypedKey,
	});

	return (
		<div style={selectStyle} {...wrapperProps}>
			<Combobox
				multiple
				allowCreate
				items={optionsData}
				value={selectedValue.map((option) => option.value)}
				onChange={(values): void => {
					discard();
					changeValues(values);
				}}
				onBlur={onBlur}
				placeholder={placeholder ?? 'Select order by'}
				searchInputProps={{
					placeholder: 'Search keys',
					filter: false,
					loading: isFetching,
					onChange: handleSearchKeys,
				}}
				loading={isFetching && !fieldKeys}
				disabled={isMetricsDataSource && isDisabledSelect}
				disabledTooltip={undefined}
				testId="order-by"
				container={container}
				contentMaxWidth="32rem"
			/>
		</div>
	);
}
