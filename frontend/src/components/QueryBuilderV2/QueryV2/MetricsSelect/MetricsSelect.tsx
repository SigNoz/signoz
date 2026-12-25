import { memo, useCallback, useMemo } from 'react';
import {
	Select,
	SelectItemKind,
	type SelectItemType,
} from '@signozhq/ui/select';
import {
	initialQueriesMap,
	initialQueryMeterWithType,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import { MetricNameSelector } from 'container/QueryBuilder/filters';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useQueryOperations } from 'hooks/queryBuilder/useQueryBuilderOperations';
import { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import { DataSource } from 'types/common/queryBuilder';

import {
	getPreviousQueryFromKey,
	getQueryKey,
	removeKeyFromPreviousQuery,
	saveAsPreviousQuery,
} from '../previousQuery.utils';

import './MetricsSelect.styles.scss';

export const SOURCE_OPTIONS: SelectItemType[] = [
	{ type: SelectItemKind.Item, value: 'metrics', label: 'Metrics' },
	{ type: SelectItemKind.Item, value: 'meter', label: 'Meter' },
];

export const MetricsSelect = memo(function MetricsSelect({
	query,
	index,
	signalSource,
	onSignalSourceChange,
	signalSourceChangeEnabled = false,
	savePreviousQuery = false,
}: {
	query: IBuilderQuery;
	index: number;
	signalSource: 'meter' | '';
	onSignalSourceChange: (value: string) => void;
	signalSourceChangeEnabled: boolean;
	savePreviousQuery: boolean;
}): JSX.Element {
	const { handleChangeAggregatorAttribute } = useQueryOperations({
		index,
		query,
	});

	const { updateAllQueriesOperators, handleSetQueryData, panelType } =
		useQueryBuilder();

	const source = useMemo(
		() => (signalSource === 'meter' ? 'meter' : 'metrics'),
		[signalSource],
	);

	const defaultMeterQuery = useMemo(
		() =>
			updateAllQueriesOperators(
				initialQueryMeterWithType,
				PANEL_TYPES.BAR,
				DataSource.METRICS,
				'meter' as 'meter' | '',
			),
		[updateAllQueriesOperators],
	);

	const defaultMetricsQuery = useMemo(
		() =>
			updateAllQueriesOperators(
				initialQueriesMap.metrics,
				PANEL_TYPES.BAR,
				DataSource.METRICS,
				'',
			),
		[updateAllQueriesOperators],
	);

	const getDefaultQueryFromSource = useCallback(
		(selectedSource: string): IBuilderQuery => {
			const isMeter = selectedSource === 'meter';
			const baseQuery = isMeter
				? defaultMeterQuery.builder.queryData[0]
				: defaultMetricsQuery.builder.queryData[0];

			return {
				...baseQuery,
				source: isMeter ? 'meter' : '',
				queryName: query.queryName,
			};
		},
		[defaultMeterQuery, defaultMetricsQuery, query.queryName],
	);

	const handleSignalSourceChange = (value: string): void => {
		let newQueryData: IBuilderQuery;

		if (savePreviousQuery) {
			const queryName = query.queryName || '';
			const dataSource = query.dataSource || '';
			const currSignalSource = query.source ?? '';
			const newSignalSource = value === 'meter' ? 'meter' : '';

			const currQueryKey = getQueryKey({
				queryName: queryName,
				dataSource: dataSource,
				signalSource: currSignalSource,
				panelType: panelType || '',
			});

			// save the current query key in session storage
			saveAsPreviousQuery(currQueryKey, query);

			const newQueryKey = getQueryKey({
				queryName: queryName,
				dataSource: dataSource,
				signalSource: newSignalSource,
				panelType: panelType || '',
			});
			const savedQuery: IBuilderQuery | null =
				getPreviousQueryFromKey(newQueryKey);

			// remove the new query key from session storage
			removeKeyFromPreviousQuery(newQueryKey);

			newQueryData = savedQuery
				? savedQuery
				: getDefaultQueryFromSource(newSignalSource);
		} else {
			newQueryData = getDefaultQueryFromSource(value);
		}

		onSignalSourceChange(value);
		handleSetQueryData(index, newQueryData);
	};

	return (
		<div className="metrics-source-select-container">
			{signalSourceChangeEnabled && (
				<Select
					placeholder="Source"
					width={120}
					items={SOURCE_OPTIONS}
					value={source}
					testId={`metrics-source-selector-${index}`}
					onChange={handleSignalSourceChange}
				/>
			)}

			<MetricNameSelector
				onChange={handleChangeAggregatorAttribute}
				query={query}
				data-testid={`metric-name-selector-${index}`}
				signalSource={signalSource || ''}
			/>
		</div>
	);
});
