import { memo } from 'react';
import { Select } from 'antd';
import { TelemetrytypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import { DataSource } from 'types/common/queryBuilder';
import { SelectOption } from 'types/common/select';

const LOGS = 'logs';
const AUDIT = 'audit';

export const LOGS_SOURCE_OPTIONS: SelectOption<string, string>[] = [
	{ value: LOGS, label: 'Logs' },
	{ value: AUDIT, label: 'Audit' },
];

export const LogsSourceSelect = memo(function LogsSourceSelect({
	query,
	index,
}: {
	query: IBuilderQuery;
	index: number;
}): JSX.Element {
	const { updateAllQueriesOperators, handleSetQueryData, panelType } =
		useQueryBuilder();

	const handleSourceChange = (value: string): void => {
		const source = value === AUDIT ? TelemetrytypesSourceDTO.audit : '';
		const defaultQuery = updateAllQueriesOperators(
			initialQueriesMap.logs,
			panelType ?? PANEL_TYPES.TIME_SERIES,
			DataSource.LOGS,
			source,
		);
		handleSetQueryData(index, {
			...defaultQuery.builder.queryData[0],
			source,
			queryName: query.queryName,
		});
	};

	return (
		<div className="metrics-source-select-container">
			<Select
				className="source-selector"
				popupClassName="qb-select-popover"
				options={LOGS_SOURCE_OPTIONS}
				value={query.source === TelemetrytypesSourceDTO.audit ? AUDIT : LOGS}
				data-testid={`logs-source-selector-${index}`}
				onChange={handleSourceChange}
			/>
		</div>
	);
});
