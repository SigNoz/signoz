import { memo, useCallback } from 'react';
import { Select } from '@signozhq/ui/select';
import { TelemetrytypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import { DataSource } from 'types/common/queryBuilder';

import { AUDIT_SOURCE, LOGS_SOURCE, LOGS_SOURCE_OPTIONS } from './constants';

import styles from './LogsSourceSelect.module.scss';

export const LogsSourceSelect = memo(function LogsSourceSelect({
	query,
	index,
}: {
	query: IBuilderQuery;
	index: number;
}): JSX.Element {
	const { updateAllQueriesOperators, handleSetQueryData, panelType } =
		useQueryBuilder();

	const handleSourceChange = useCallback(
		(value: string): void => {
			const source = value === AUDIT_SOURCE ? TelemetrytypesSourceDTO.audit : '';
			const defaultQuery = updateAllQueriesOperators(
				initialQueriesMap.logs,
				panelType ?? PANEL_TYPES.TIME_SERIES,
				DataSource.LOGS,
				source,
			);
			handleSetQueryData(index, {
				...defaultQuery.builder.queryData[0],
				queryName: query.queryName,
			});
		},
		[
			updateAllQueriesOperators,
			panelType,
			handleSetQueryData,
			index,
			query.queryName,
		],
	);

	return (
		<div className={styles.logsSourceSelect}>
			<Select
				items={LOGS_SOURCE_OPTIONS}
				placeholder="Source"
				width={120}
				value={
					query.source === TelemetrytypesSourceDTO.audit ? AUDIT_SOURCE : LOGS_SOURCE
				}
				onChange={handleSourceChange}
				testId={`logs-source-selector-${index}`}
			/>
		</div>
	);
});
