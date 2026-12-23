import { useState } from 'react';
import { useCopyToClipboard } from 'react-use';
import { Color } from '@signozhq/design-tokens';
import { Spinner } from '@signozhq/ui/spinner';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Button } from '@signozhq/ui/button';
import { Combobox } from '@signozhq/ui/combobox';
import {
	type FilterOption,
	useGetAllFilters,
} from 'components/CeleryTask/CeleryTaskConfigOptions/useGetCeleryFilters';
import { QueryParams } from 'constants/query';
import { navigate } from 'lib/router/navigation';
import { useAppLocation } from 'lib/router/useAppLocation';
import type { AppLocation } from 'lib/router/types';
import useDebouncedFn from 'hooks/useDebouncedFunction';
import useUrlQuery from 'hooks/useUrlQuery';
import { Check, Share2 } from '@signozhq/icons';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';
import { DataSource } from 'types/common/queryBuilder';

import './MQConfigOptions.styles.scss';

type ConfigOptionType = 'group' | 'topic' | 'partition';

const getPlaceholder = (type: ConfigOptionType): string => {
	switch (type) {
		case 'group':
			return 'Consumer Groups';
		case 'topic':
			return 'Topics';
		case 'partition':
			return 'Partitions';
		default:
			return '';
	}
};

const useConfigOptions = (
	type: ConfigOptionType,
): {
	searchText: string;
	handleSearch: (value: string) => void;
	isFetching: boolean;
	options: FilterOption[];
} => {
	const [searchText, setSearchText] = useState<string>('');
	const { isFetching, options } = useGetAllFilters({
		attributeKey: type,
		searchText,
		dataSource: DataSource.METRICS,
		metricName: 'kafka.consumer_group.lag',
		filterAttributeKeyDataType: DataTypes.String,
	});
	const handleDebouncedSearch = useDebouncedFn((searchText): void => {
		setSearchText(searchText as string);
	}, 500);

	const handleSearch = (value: string): void => {
		handleDebouncedSearch(value || '');
	};

	return { searchText, handleSearch, isFetching, options };
};

function setQueryParamsForConfigOptions(
	value: string[],
	urlQuery: URLSearchParams,
	location: AppLocation,
	queryParams: QueryParams,
): void {
	urlQuery.set(queryParams, value.join(','));
	const generatedUrl = `${location.pathname}?${urlQuery.toString()}`;
	navigate(generatedUrl, { replace: true });
}

function getConfigValuesFromQueryParams(
	queryParams: QueryParams,
	urlQuery: URLSearchParams,
): string[] {
	const value = urlQuery.get(queryParams);
	return value ? value.split(',') : [];
}

function ConfigSelect({
	type,
	options,
	isFetching,
	value,
	onSearch,
	onChange,
}: {
	type: ConfigOptionType;
	options: FilterOption[];
	isFetching: boolean;
	value: string[];
	onSearch: (value: string) => void;
	onChange: (value: string[]) => void;
}): JSX.Element {
	const placeholder = getPlaceholder(type);

	return (
		<div className="config-select-option">
			<Combobox
				multiple
				testId={`mq-config-${type}`}
				aria-label={placeholder}
				placeholder={placeholder}
				searchInputProps={{
					placeholder: `Search ${placeholder}`,
					onChange: onSearch,
				}}
				items={options.map((option) => ({
					type: 'item',
					value: option.value,
					label: option.label,
				}))}
				loading={isFetching}
				loadingContent={
					<span>
						<Spinner size={14} role="status" aria-label="Loading" /> Loading...
					</span>
				}
				noContent={<span>No {placeholder} found</span>}
				maxDisplayedPills={4}
				width="100%"
				value={value}
				onChange={(next): void => {
					onSearch('');
					onChange(next);
				}}
			/>
		</div>
	);
}

function MessagingQueuesConfigOptions(): JSX.Element {
	const urlQuery = useUrlQuery();
	const location = useAppLocation();

	const resetTabularConfigDetailsOnChange = (): void => {
		urlQuery.delete(QueryParams.selectedTimelineQuery);
		const generatedUrl = `${location.pathname}?${urlQuery.toString()}`;
		navigate(generatedUrl, { replace: true });
	};

	const {
		handleSearch: handleConsumerGrpSearch,
		isFetching: isFetchingConsumerGrp,
		options: consumerGrpOptions,
	} = useConfigOptions('group');
	const {
		handleSearch: handleTopicSearch,
		isFetching: isFetchingTopic,
		options: topicOptions,
	} = useConfigOptions('topic');
	const {
		handleSearch: handlePartitionSearch,
		isFetching: isFetchingPartition,
		options: partitionOptions,
	} = useConfigOptions('partition');

	const [isURLCopied, setIsURLCopied] = useState(false);

	const [, handleCopyToClipboard] = useCopyToClipboard();

	return (
		<div className="mq-config">
			<div className="config-options">
				<ConfigSelect
					type="group"
					options={consumerGrpOptions}
					isFetching={isFetchingConsumerGrp}
					value={getConfigValuesFromQueryParams(QueryParams.consumerGrp, urlQuery)}
					onSearch={handleConsumerGrpSearch}
					onChange={(value): void => {
						setQueryParamsForConfigOptions(
							value,
							urlQuery,
							location,
							QueryParams.consumerGrp,
						);
						resetTabularConfigDetailsOnChange();
					}}
				/>
				<ConfigSelect
					type="topic"
					options={topicOptions}
					isFetching={isFetchingTopic}
					value={getConfigValuesFromQueryParams(QueryParams.topic, urlQuery)}
					onSearch={handleTopicSearch}
					onChange={(value): void => {
						setQueryParamsForConfigOptions(
							value,
							urlQuery,
							location,
							QueryParams.topic,
						);
						resetTabularConfigDetailsOnChange();
					}}
				/>
				<ConfigSelect
					type="partition"
					options={partitionOptions}
					isFetching={isFetchingPartition}
					value={getConfigValuesFromQueryParams(QueryParams.partition, urlQuery)}
					onSearch={handlePartitionSearch}
					onChange={(value): void => {
						setQueryParamsForConfigOptions(
							value,
							urlQuery,
							location,
							QueryParams.partition,
						);
						resetTabularConfigDetailsOnChange();
					}}
				/>
			</div>
			<Tooltip title="Share This">
				<Button
					variant="outlined"
					color="secondary"
					size="md"
					icon
					aria-label="Share This"
					onClick={(): void => {
						handleCopyToClipboard(window.location.href);
						setIsURLCopied(true);
						setTimeout(() => {
							setIsURLCopied(false);
						}, 1000);
					}}
				>
					{isURLCopied ? (
						<Check size={14} color={Color.BG_FOREST_500} />
					) : (
						<Share2 size={14} />
					)}
				</Button>
			</Tooltip>
		</div>
	);
}

export default MessagingQueuesConfigOptions;
