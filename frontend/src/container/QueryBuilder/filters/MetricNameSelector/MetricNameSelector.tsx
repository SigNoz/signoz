import {
	type FocusEvent,
	type FormEvent,
	type KeyboardEvent as ReactKeyboardEvent,
	memo,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { flushSync } from 'react-dom';
import { Spinner } from '@signozhq/ui/spinner';
import {
	Combobox,
	ComboboxItemKind,
	type ComboboxItemType,
} from '@signozhq/ui/combobox';
import { Typography } from '@signozhq/ui/typography';
import { useListMetrics } from 'api/generated/services/metrics';
import { MetricsexplorertypesListMetricDTO } from 'api/generated/services/sigNoz.schemas';
import { ATTRIBUTE_TYPES, toAttributeType } from 'constants/queryBuilder';
import { DEBOUNCE_DELAY } from 'constants/queryBuilderFilterConfig';
import useDebounce from 'hooks/useDebounce';
import {
	BaseAutocompleteData,
	DataTypes,
} from 'types/api/queryBuilder/queryAutocompleteResponse';
import { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import { MetricAggregation } from 'types/api/v5/queryRange';
import { usePopupContainer } from 'utils/selectPopupContainer';

import { selectStyle } from '../QueryBuilderSearchV2/config';
import OptionRenderer from '../OptionRenderer/OptionRenderer';

export type MetricNameSelectorProps = {
	query: IBuilderQuery;
	onChange: (value: BaseAutocompleteData, isEditMode?: boolean) => void;
	disabled?: boolean;
	defaultValue?: string;
	onSelect?: (value: BaseAutocompleteData) => void;
	signalSource?: 'meter' | '';
	'data-testid'?: string;
};

function getAttributeType(
	metric: MetricsexplorertypesListMetricDTO,
): ATTRIBUTE_TYPES | '' {
	return toAttributeType(metric.type, metric.isMonotonic, metric.temporality);
}

function createAutocompleteData(
	metricName: string,
	type: string,
): BaseAutocompleteData {
	return { key: metricName, type, dataType: DataTypes.Float64 };
}

// N.B on the metric name selector behaviour.
//
// Metric aggregation options resolution:
//   The component maintains a ref (metricsRef) of the latest API results.
//   When the user commits a metric name (via dropdown select, blur, or Cmd+Enter),
//   resolveMetricFromText looks up the metric in metricsRef to determine its type
//   (Sum, Gauge, Histogram, etc.). If the metric isn't found (e.g. the user typed
//   a name before the debounced search returned), the type is empty and downstream
//   treats it as unknown.
//
// Selection handling:
//   - Dropdown select: user picks from the dropdown; type is always resolved
//      since the option came from the current API results.
//   - Blur: user typed a name and tabbed/clicked away without selecting from
//      the dropdown. If the name differs from the current metric, it's resolved
//      and committed. An empty search or Escape keeps the current metric name.
//   - Cmd/Ctrl+Enter: resolves the typed name and commits it using flushSync
//      so the state update is processed synchronously before QueryBuilderV2's
//      onKeyDownCapture fires handleRunQuery. Uses document-level capture phase
//      to run before React's root-level event dispatch. However, there is still one
//      need to be handled here. TODO(srikanthccv): enter before n/w req completion
//
// Edit mode:
//   When a saved query is loaded, the metric name may be set via aggregations
//   but aggregateAttribute.type may be missing. Once the API returns metric data,
//   the component calls onChange with isEditMode=true to backfill the type without
//   resetting aggregation options.
//
// Signal source:
//   When signalSource is 'meter', the API is filtered to meter metrics only.
//   Changing signalSource clears the input and search text.

export const MetricNameSelector = memo(function MetricNameSelector({
	query,
	onChange,
	disabled,
	defaultValue,
	onSelect,
	signalSource,
	'data-testid': dataTestId,
}: MetricNameSelectorProps): JSX.Element {
	const container = usePopupContainer();
	const currentMetricName =
		(query.aggregations?.[0] as MetricAggregation)?.metricName ||
		query.aggregateAttribute?.key ||
		'';

	const [inputValue, setInputValue] = useState<string>(
		currentMetricName || defaultValue || '',
	);
	const [searchText, setSearchText] = useState<string>(currentMetricName);
	// Typed and not committed. The combobox empties its search as it closes, before
	// the blur, so the text is read off the input events instead.
	const [typedName, setTypedName] = useState<string>('');

	const metricsRef = useRef<MetricsexplorertypesListMetricDTO[]>([]);
	const prevSignalSourceRef = useRef(signalSource);

	useEffect(() => {
		setInputValue(currentMetricName || defaultValue || '');
		if (currentMetricName) {
			setSearchText(currentMetricName);
		}
	}, [defaultValue, currentMetricName]);

	useEffect(() => {
		if (prevSignalSourceRef.current !== signalSource) {
			const previousSignalSource = prevSignalSourceRef.current;
			prevSignalSourceRef.current = signalSource;

			const isNormalizationTransition =
				(previousSignalSource === undefined && signalSource === '') ||
				(previousSignalSource === '' && signalSource === undefined);

			if (isNormalizationTransition && currentMetricName) {
				setSearchText(currentMetricName);
				setInputValue(currentMetricName || defaultValue || '');
				return;
			}

			setSearchText('');
			setInputValue('');
			setTypedName('');
		}
	}, [signalSource, currentMetricName, defaultValue]);

	const debouncedValue = useDebounce(searchText, DEBOUNCE_DELAY);

	const {
		isFetching,
		isError,
		data: listMetricsData,
	} = useListMetrics(
		{
			searchText: debouncedValue,
			limit: 100,
			source: signalSource || undefined,
		} as Record<string, unknown>,
		{
			query: {
				keepPreviousData: false,
				retry: 2,
			},
		},
	);

	const isSearching = isFetching || searchText !== debouncedValue;

	const metrics = useMemo(
		() => listMetricsData?.data?.metrics ?? [],
		[listMetricsData],
	);

	useEffect(() => {
		metricsRef.current = metrics;
	}, [metrics]);

	const optionsData = useMemo((): ComboboxItemType[] => {
		if (!metrics.length) {
			return [];
		}

		return metrics.map((metric) => ({
			type: ComboboxItemKind.Item,
			label: (
				<OptionRenderer
					label={metric.metricName}
					value={metric.metricName}
					dataType={DataTypes.Float64}
					type={getAttributeType(metric) || ''}
				/>
			),
			displayValue: metric.metricName,
			value: metric.metricName,
		}));
	}, [metrics]);

	useEffect(() => {
		const metricName =
			(query.aggregations?.[0] as MetricAggregation)?.metricName ||
			query.aggregateAttribute?.key;
		const hasAggregateAttributeType = query.aggregateAttribute?.type;

		if (metricName && !hasAggregateAttributeType && metrics.length > 0) {
			const found = metrics.find((m) => m.metricName === metricName);
			if (found) {
				onChange(
					createAutocompleteData(found.metricName, getAttributeType(found)),
					true,
				);
			}
		}
	}, [
		metrics,
		query.aggregations,
		query.aggregateAttribute?.key,
		query.aggregateAttribute?.type,
		onChange,
	]);

	const resolveMetricFromText = useCallback(
		(text: string): BaseAutocompleteData => {
			const found = metricsRef.current.find((m) => m.metricName === text);
			if (found) {
				return createAutocompleteData(found.metricName, getAttributeType(found));
			}
			return createAutocompleteData(text, '');
		},
		[],
	);

	const placeholder = useMemo(() => {
		if (signalSource === 'meter') {
			return 'Search for a meter metric...';
		}
		return 'Search for a metric...';
	}, [signalSource]);

	const handleSelect = useCallback(
		(value: string | undefined): void => {
			setTypedName('');
			if (value === undefined) {
				return;
			}
			const resolved = resolveMetricFromText(value);
			setInputValue(value);
			onChange(resolved);
			if (onSelect) {
				onSelect(resolved);
			}
			setSearchText('');
		},
		[onChange, onSelect, resolveMetricFromText],
	);

	const commitTypedName = useCallback((): void => {
		const typedValue = typedName.trim();
		if (typedValue && typedValue !== currentMetricName) {
			setInputValue(typedValue);
			onChange(resolveMetricFromText(typedValue));
		}
	}, [typedName, currentMetricName, onChange, resolveMetricFromText]);

	const handleBlur = useCallback(() => {
		commitTypedName();
		setTypedName('');
	}, [commitTypedName]);

	const handleInput = (event: FormEvent<HTMLElement>): void => {
		if (event.target instanceof HTMLInputElement) {
			setTypedName(event.target.value);
		}
	};

	// The search opens empty, so it lists every metric instead of the current one.
	const handleFocus = (event: FocusEvent<HTMLElement>): void => {
		if (event.target instanceof HTMLInputElement && !typedName) {
			setSearchText('');
		}
	};

	const handleEscape = (event: ReactKeyboardEvent<HTMLElement>): void => {
		if (event.key === 'Escape') {
			setTypedName('');
		}
	};

	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent): void => {
			if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
				flushSync(commitTypedName);
			}
		};

		document.addEventListener('keydown', handleKeyDown, true);
		return (): void => {
			document.removeEventListener('keydown', handleKeyDown, true);
		};
	}, [commitTypedName]);

	return (
		<div
			style={selectStyle}
			onInput={handleInput}
			onFocus={handleFocus}
			onKeyDownCapture={handleEscape}
		>
			<Combobox
				// The create row would replace the error, and picking it before the results
				// arrive would lose the metric's type.
				allowCreate={!isError && !isSearching}
				items={optionsData}
				value={inputValue}
				onChange={handleSelect}
				onBlur={handleBlur}
				placeholder={placeholder}
				searchInputProps={{
					placeholder,
					filter: false,
					onChange: setSearchText,
				}}
				loading={isSearching}
				loadingContent={
					<Spinner
						size={14}
						role="status"
						aria-label="Loading"
						testId="metric-name-selector-loading"
					/>
				}
				noContent={
					isError ? (
						<Typography
							variant="paragraph"
							size="small"
							weight="regular"
							color="danger"
							as="span"
							textOverflow="wrap"
						>
							Failed to load metrics
						</Typography>
					) : undefined
				}
				disabled={disabled}
				disabledTooltip={undefined}
				testId={dataTestId}
				container={container}
				contentMaxWidth="32rem"
			/>
		</div>
	);
});
