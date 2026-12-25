import { useMemo } from 'react';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import { QuickfiltertypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { FieldKeysConfig } from 'api/querySuggestions/types';
import OverlayScrollbar from 'components/OverlayScrollbar/OverlayScrollbar';
import {
	QUICK_FILTER_SOURCE_TO_SIGNAL,
	QUICK_FILTER_SOURCE_TO_SOURCE,
} from 'components/QuickFilters/constants';
import { buildCompositeKey } from 'container/OptionsMenu/utils';
import { useFieldKeysSuggestion } from 'hooks/querySuggestions/useFieldKeysSuggestion';
import {
	BuilderQueryType,
	FieldContext,
	FieldDataType,
	TelemetryFieldKey,
} from 'types/api/v5/queryRange';

function OtherFiltersSkeleton(): JSX.Element {
	return (
		<div className="qf-other-filters-skeleton">
			{Array.from({ length: 5 }).map((_, index) => (
				<Skeleton.Input
					size="sm"
					active
					width={300}
					// eslint-disable-next-line react/no-array-index-key
					key={index}
				/>
			))}
		</div>
	);
}

function OtherFilters({
	savedFiltersSource,
	inputValue,
	addedFilters,
	setAddedFilters,
}: {
	savedFiltersSource: QuickfiltertypesSourceDTO;
	inputValue: string;
	addedFilters: TelemetryFieldKey[];
	setAddedFilters: React.Dispatch<React.SetStateAction<TelemetryFieldKey[]>>;
}): JSX.Element {
	const isAIObservability =
		savedFiltersSource === QuickfiltertypesSourceDTO.ai_observability;

	const builderQueryType: BuilderQueryType | undefined = isAIObservability
		? 'builder_ai_query'
		: undefined;

	const fieldKeysConfig: FieldKeysConfig = isAIObservability
		? { searchText: inputValue }
		: {
				searchText: inputValue,
				signal: QUICK_FILTER_SOURCE_TO_SIGNAL[savedFiltersSource],
				source: QUICK_FILTER_SOURCE_TO_SOURCE[savedFiltersSource],
			};

	const { data: fetchedKeys, isFetching } = useFieldKeysSuggestion(
		fieldKeysConfig,
		builderQueryType,
	);

	const otherFilters = useMemo<TelemetryFieldKey[]>(() => {
		// Normalize: synthesize the composite `key` once so downstream reads (dedupe,
		// add, render) can trust it.
		const suggestions: TelemetryFieldKey[] = (fetchedKeys ?? []).map((attr) => ({
			name: attr.name,
			signal: attr.signal as TelemetryFieldKey['signal'],
			fieldContext: attr.fieldContext as FieldContext,
			fieldDataType: attr.fieldDataType as FieldDataType,
			key: buildCompositeKey(attr.name, attr.fieldContext, attr.fieldDataType),
		}));

		const addedKeys = new Set(
			addedFilters.map((filter) =>
				buildCompositeKey(filter.name, filter.fieldContext, filter.fieldDataType),
			),
		);
		return suggestions.filter((attr) => !addedKeys.has(attr.key as string));
	}, [fetchedKeys, addedFilters]);

	const handleAddFilter = (filter: TelemetryFieldKey): void => {
		setAddedFilters((prev) => [...prev, filter]);
	};

	const renderFilters = (): React.ReactNode => {
		if (isFetching) {
			return <OtherFiltersSkeleton />;
		}
		if (!otherFilters?.length) {
			return <div className="no-values-found">No values found</div>;
		}

		return otherFilters.map((filter) => (
			<div key={filter.key} className="qf-filter-item other-filters-item">
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					display="block"
					textOverflow="ellipsis"
				>
					{filter.name}
				</Typography>
				<div className="add-filter-btn">
					<Button
						variant="outlined"
						color="secondary"
						size="sm"
						testId={`quick-filters-add-${filter.key}`}
						onClick={(): void => handleAddFilter(filter)}
					>
						Add
					</Button>
				</div>
			</div>
		));
	};

	return (
		<div className="qf-filters other-filters" data-testid="quick-filters-other">
			<div className="qf-filters-header">OTHER FILTERS</div>
			<div className="qf-other-filters-list">
				<OverlayScrollbar>
					<>{renderFilters()}</>
				</OverlayScrollbar>
			</div>
		</div>
	);
}

export default OtherFilters;
