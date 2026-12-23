import { memo } from 'react';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import { usePopupContainer } from 'utils/selectPopupContainer';
// ** Helpers
import { transformToUpperCase } from 'utils/transformToUpperCase';

// ** Types
import { QueryLabelProps } from './DataSourceDropdown.interfaces';
import { signalsToDataSources } from './DataSourceDropdown.utils';

const ALL_SIGNALS = [
	TelemetrytypesSignalDTO.logs,
	TelemetrytypesSignalDTO.metrics,
	TelemetrytypesSignalDTO.traces,
];

export const DataSourceDropdown = memo(function DataSourceDropdown(
	props: QueryLabelProps,
): JSX.Element {
	const { onChange, value, allowedDataSources = ALL_SIGNALS } = props;
	const container = usePopupContainer();

	const dataSources = signalsToDataSources(allowedDataSources);

	const handleChange = (next: string): void => {
		const dataSource = dataSources.find((source) => source === next);
		if (dataSource) {
			onChange(dataSource);
		}
	};

	return (
		<Select
			aria-label="Data source"
			placeholder="Select a data source"
			items={dataSources.map((source) => ({
				type: SelectItemKind.Item,
				label: transformToUpperCase(source),
				value: source,
			}))}
			onChange={handleChange}
			testId={props['data-testid']}
			value={value ?? dataSources[0]}
			container={container}
			width="7.5rem"
		/>
	);
});
