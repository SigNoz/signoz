import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import { Spinner } from '@signozhq/ui/spinner';
import Empty from 'periscope/components/Empty/Empty';
import {
	getListMetricsQueryKey,
	useListMetrics,
} from 'api/generated/services/metrics';
import { Filter } from 'api/v5/v5';
import {
	convertExpressionToFilters,
	convertFiltersToExpression,
} from 'components/QueryBuilderV2/utils';
import useDebouncedFn from 'hooks/useDebouncedFunction';
import { Search } from '@signozhq/icons';

function MetricNameSearch({
	queryFilterExpression,
	onFilterChange,
}: {
	queryFilterExpression: Filter;
	onFilterChange: (value: string) => void;
}): JSX.Element {
	const [isPopoverOpen, setIsPopoverOpen] = useState<boolean>(false);
	const popover = usePopoverHandle(setIsPopoverOpen);
	const [searchString, setSearchString] = useState<string>('');
	const [debouncedSearchString, setDebouncedSearchString] = useState<string>('');
	const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
	const {
		data: metricNameListData,
		isLoading: isLoadingMetricNameFilterValues,
		isError: isErrorMetricNameFilterValues,
	} = useListMetrics(
		{
			searchText: debouncedSearchString,
			limit: 10,
		},
		{
			query: {
				enabled: isPopoverOpen,
				refetchOnWindowFocus: false,
				queryKey: [
					...getListMetricsQueryKey({
						searchText: debouncedSearchString,
						limit: 10,
					}),
					'search',
					isPopoverOpen,
				],
			},
		},
	);

	const handleSelect = useCallback(
		(selectedMetricName: string): void => {
			const queryFilters = convertExpressionToFilters(
				queryFilterExpression.expression,
			);
			const newFilters = {
				items: [
					...queryFilters,
					{
						id: 'metric_name',
						op: 'CONTAINS',
						key: {
							id: 'metric_name',
							key: 'metric_name',
							type: 'tag',
						},
						value: selectedMetricName,
					},
				],
				op: 'and',
			};
			const newFilterExpression = convertFiltersToExpression(newFilters);
			onFilterChange(newFilterExpression.expression);
			popover.close();
		},
		[queryFilterExpression, onFilterChange, popover],
	);

	const metricNameFilterValues = useMemo(
		() => metricNameListData?.data?.metrics?.map((m) => m.metricName) || [],
		[metricNameListData],
	);

	const debouncedUpdate = useDebouncedFn((value) => {
		setDebouncedSearchString(value as string);
	}, 400);

	const handleInputChange = useCallback(
		(event: React.ChangeEvent<HTMLInputElement>): void => {
			const value = event.target.value.trim();
			setSearchString(value);
			debouncedUpdate(value);
		},
		[debouncedUpdate],
	);

	const handleKeyDown = useCallback(
		(event: React.KeyboardEvent<HTMLInputElement>): void => {
			const count = metricNameFilterValues.length;
			if (event.key === 'ArrowDown') {
				event.preventDefault();
				setHighlightedIndex((prev) => (prev < count - 1 ? prev + 1 : 0));
			} else if (event.key === 'ArrowUp') {
				event.preventDefault();
				setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : count - 1));
			} else if (event.key === 'Enter') {
				event.preventDefault();
				if (highlightedIndex >= 0 && metricNameFilterValues[highlightedIndex]) {
					handleSelect(metricNameFilterValues[highlightedIndex]);
				} else if (highlightedIndex === -1 && searchString) {
					handleSelect(searchString);
				}
			}
		},
		[highlightedIndex, metricNameFilterValues, searchString, handleSelect],
	);

	useEffect(() => {
		if (!isPopoverOpen) {
			setSearchString('');
			setDebouncedSearchString('');
			setHighlightedIndex(-1);
		}
	}, [isPopoverOpen]);

	const renderOption = (name: string, isHighlighted: boolean): JSX.Element => {
		const props = {
			color: 'secondary',
			size: 'md',
			width: '100%',
			onClick: (): void => handleSelect(name),
			children: name,
		} as const;
		return isHighlighted ? (
			<Button variant="solid" {...props} />
		) : (
			<Button variant="ghost" {...props} />
		);
	};

	const renderResults = (): React.ReactNode => {
		if (isLoadingMetricNameFilterValues) {
			return (
				<div className="metric-name-search-popover__status">
					<Spinner role="status" aria-label="Loading" />
				</div>
			);
		}
		if (isErrorMetricNameFilterValues) {
			return (
				<Empty
					className="metric-name-search-popover__status"
					description="Error fetching metric names"
				/>
			);
		}
		if (metricNameFilterValues.length === 0) {
			return (
				<Empty
					className="metric-name-search-popover__status"
					description="No metric names found"
				/>
			);
		}
		return metricNameFilterValues.map((name, index) => (
			<li key={name}>{renderOption(name, highlightedIndex === index)}</li>
		));
	};

	return (
		<Popover
			handle={popover}
			side="bottom"
			align="start"
			aria-label="Search metric name"
			nativeButton
			trigger={
				<Button
					variant="ghost"
					color="secondary"
					size="md"
					icon
					testId="metric-name-search-button"
					aria-label="Search metric name"
				>
					<Search size={14} />
				</Button>
			}
		>
			<div className="metric-name-search-popover">
				<Input
					testId="metric-name-search-input"
					placeholder="Search..."
					value={searchString}
					onChange={handleInputChange}
					onKeyDown={handleKeyDown}
				/>
				<ul
					className="metric-name-search-popover-menu"
					data-testid="metric-name-search-list"
				>
					{searchString && <li>{renderOption(searchString, false)}</li>}
					{renderResults()}
				</ul>
			</div>
		</Popover>
	);
}

export default MetricNameSearch;
