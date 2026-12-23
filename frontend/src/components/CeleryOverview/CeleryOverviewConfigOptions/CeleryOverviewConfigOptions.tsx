import { useCallback } from 'react';
import { Spinner } from '@signozhq/ui/spinner';
import { Combobox, ComboboxItemType } from '@signozhq/ui/combobox';
import { TelemetrytypesFieldContextDTO } from 'api/generated/services/sigNoz.schemas';
import Row from 'periscope/components/Row/Row';
import { navigate } from 'lib/router/navigation';
import { useAppLocation } from 'lib/router/useAppLocation';
import {
	getValuesFromQueryParams,
	setQueryParamsFromOptions,
} from 'components/CeleryTask/CeleryUtils';
import { useCeleryFilterOptions } from 'components/CeleryTask/useCeleryFilterOptions';
import { QueryParams } from 'constants/query';
import useUrlQuery from 'hooks/useUrlQuery';

import './CeleryOverviewConfigOptions.styles.scss';

export interface SelectOptionConfig {
	placeholder: string;
	queryParam: QueryParams;
	filterType: string | string[];
	fieldContext?: TelemetrytypesFieldContextDTO;
	shouldSetQueryParams?: boolean;
	onChange?: (value: string | string[]) => void;
	values?: string | string[];
	isMultiple?: boolean;
}

export function FilterSelect({
	placeholder,
	queryParam,
	filterType,
	fieldContext,
	values,
	shouldSetQueryParams,
	onChange,
	isMultiple,
}: SelectOptionConfig): JSX.Element {
	const { handleSearch, isFetching, options } = useCeleryFilterOptions(
		filterType,
		fieldContext,
	);

	const urlQuery = useUrlQuery();
	const location = useAppLocation();

	// Use externally provided `values` if `shouldSetQueryParams` is false, otherwise get from URL params.
	const selectValue =
		!shouldSetQueryParams && !!values?.length
			? values
			: getValuesFromQueryParams(queryParam, urlQuery) || [];

	const items: ComboboxItemType[] = options.map((option) => ({
		type: 'item',
		value: option.value,
		label: option.value,
	}));

	const handleSelectChange = useCallback(
		(value: string | string[]): void => {
			handleSearch('');
			if (shouldSetQueryParams) {
				setQueryParamsFromOptions(
					[value].flat(),
					urlQuery,
					navigate,
					location,
					queryParam,
				);
			}
			onChange?.(value);
		},
		[
			handleSearch,
			shouldSetQueryParams,
			urlQuery,
			location,
			queryParam,
			onChange,
		],
	);

	const commonProps = {
		items,
		placeholder,
		'aria-label': placeholder,
		searchInputProps: {
			placeholder: `Search ${placeholder}`,
			onChange: handleSearch,
		},
		allowClear: true,
		allowCreate: (query: string): string => query,
		loading: isFetching,
		loadingContent: (
			<span>
				<Spinner size={14} role="status" aria-label="Loading" /> Loading...
			</span>
		),
		noContent: <span>No {placeholder} found</span>,
		testId: `celery-filter-${queryParam}`,
		width: '100%',
	};

	return (
		<div className="config-select-option" key={filterType.toString()}>
			{isMultiple ? (
				<Combobox
					{...commonProps}
					multiple
					maxDisplayedPills={4}
					value={[selectValue].flat()}
					onChange={handleSelectChange}
				/>
			) : (
				<Combobox
					{...commonProps}
					value={[selectValue].flat()[0] ?? ''}
					onChange={(value): void => handleSelectChange(value ?? '')}
				/>
			)}
		</div>
	);
}

FilterSelect.defaultProps = {
	fieldContext: undefined,
	shouldSetQueryParams: true,
	onChange: (): void => {},
	values: [],
	isMultiple: true,
};

function CeleryOverviewConfigOptions(): JSX.Element {
	const selectConfigs: SelectOptionConfig[] = [
		{
			placeholder: 'Service Name',
			queryParam: QueryParams.service,
			filterType: 'service.name',
			fieldContext: TelemetrytypesFieldContextDTO.resource,
		},
		{
			placeholder: 'Span Name',
			queryParam: QueryParams.spanName,
			filterType: 'name',
			fieldContext: TelemetrytypesFieldContextDTO.span,
		},
		{
			placeholder: 'Msg System',
			queryParam: QueryParams.msgSystem,
			filterType: 'messaging.system',
		},
		{
			placeholder: 'Destination',
			queryParam: QueryParams.destination,
			filterType: ['messaging.destination.name', 'messaging.destination'],
		},
		{
			placeholder: 'Kind',
			queryParam: QueryParams.kindString,
			filterType: 'kind_string',
		},
	];

	return (
		<div className="celery-overview-filters">
			<Row className="celery-filters">
				{selectConfigs.map((config) => (
					<FilterSelect
						key={config.filterType.toString()}
						placeholder={config.placeholder}
						queryParam={config.queryParam}
						filterType={config.filterType}
						fieldContext={config.fieldContext}
					/>
				))}
			</Row>
		</div>
	);
}

export default CeleryOverviewConfigOptions;
