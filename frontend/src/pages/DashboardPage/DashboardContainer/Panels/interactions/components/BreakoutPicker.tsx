import { useMemo, useState } from 'react';
import { useQuery } from 'react-query';
import { Search } from '@signozhq/icons';
import { Divider } from '@signozhq/ui/divider';
import { Input } from '@signozhq/ui/input';
import { Typography } from '@signozhq/ui/typography';
import { getKeySuggestions } from 'api/querySuggestions/getKeySuggestions';
import type { BreakoutAttributeType } from 'container/QueryTable/Drilldown/types';
import useDebounce from 'hooks/useDebounce';
import type { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import type { MetricAggregation } from 'types/api/v5/queryRange';
import { fieldDataTypeToDataType } from 'utils/fieldDataType';

import ActionRow from './ActionRow';

import styles from './ActionList.module.scss';

interface BreakoutPickerProps {
	/** The query to regroup; its signal scopes the attributes offered. */
	queryData: IBuilderQuery;
	onPick: (groupBy: BreakoutAttributeType) => void;
}

const SEARCH_DEBOUNCE_MS = 400;

/** A searchable list of the attributes the query can be grouped by, minus those it already is. */
export default function BreakoutPicker({
	queryData,
	onPick,
}: BreakoutPickerProps): JSX.Element {
	const [searchText, setSearchText] = useState('');
	const debouncedSearchText = useDebounce(searchText, SEARCH_DEBOUNCE_MS);
	const metricName =
		(queryData.aggregations?.[0] as MetricAggregation | undefined)?.metricName ||
		queryData.aggregateAttribute?.key;

	const { data, isFetching } = useQuery(
		['keySuggestions', queryData.dataSource, debouncedSearchText, metricName],
		() =>
			getKeySuggestions({
				signal: queryData.dataSource,
				searchText: debouncedSearchText,
				metricName,
			}),
	);

	const options = useMemo((): BreakoutAttributeType[] => {
		const grouped = new Set((queryData.groupBy ?? []).map((item) => item.key));
		return Object.values(data?.data?.data?.keys ?? {})
			.flat()
			.map((key) => ({
				key: key.name,
				dataType: fieldDataTypeToDataType(key.fieldDataType),
				type: '',
			}))
			.filter((item) => !grouped.has(item.key));
	}, [data, queryData.groupBy]);

	return (
		<>
			<div className={styles.search}>
				<Input
					variant="unstyled"
					size="sm"
					prefix={<Search size={14} />}
					placeholder="Search breakout options..."
					aria-label="Search breakout options"
					value={searchText}
					onChange={(event): void => setSearchText(event.target.value.trim())}
					testId="drilldown-breakout-search"
				/>
			</div>
			<div className={styles.divider}>
				<Divider />
			</div>
			<div className={styles.list} data-testid="drilldown-breakout-options">
				{isFetching && options.length === 0 && (
					<div className={styles.empty}>
						<Typography
							variant="label"
							size="base"
							weight="regular"
							color="secondary"
							as="div"
							textOverflow="wrap"
						>
							Loading attributes…
						</Typography>
					</div>
				)}
				{!isFetching && options.length === 0 && (
					<div className={styles.empty}>
						<Typography
							variant="label"
							size="base"
							weight="regular"
							color="secondary"
							as="div"
							textOverflow="wrap"
						>
							No matching attributes
						</Typography>
					</div>
				)}
				{options.map((option) => (
					<ActionRow
						key={option.key}
						label={option.key}
						onClick={(): void => onPick(option)}
						testId="drilldown-breakout-option"
					/>
				))}
			</div>
		</>
	);
}
