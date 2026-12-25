import { ChangeEvent, useCallback } from 'react';
import { Input } from '@signozhq/ui/input';
import InputPrefixLabel from 'container/QueryBuilder/components/InputPrefixLabel/InputPrefixLabel';
import { LEGEND } from 'constants/global';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { IPromQLQuery } from 'types/api/queryBuilder/queryBuilderData';
import { EQueryType } from 'types/common/dashboard';
import { getFormatedLegend } from 'utils/getFormatedLegend';

import QueryHeader from 'container/QueryBuilder/rawQueryEditors/QueryHeader';

interface IPromQLQueryBuilderProps {
	queryData: IPromQLQuery;
	queryIndex: number;
	deletable: boolean;
}

function PromQLQueryBuilder({
	queryData,
	queryIndex,
	deletable,
}: IPromQLQueryBuilderProps): JSX.Element {
	const { handleSetQueryItemData, removeQueryTypeItemByIndex } =
		useQueryBuilder();

	const handleRemoveQuery = useCallback(() => {
		removeQueryTypeItemByIndex(EQueryType.PROM, queryIndex);
	}, [queryIndex, removeQueryTypeItemByIndex]);

	const handleUpdateQuery = useCallback(
		(e: ChangeEvent<HTMLInputElement>) => {
			const { name } = e.target;
			let { value } = e.target;
			if (name === LEGEND) {
				value = getFormatedLegend(value);
			}
			const newQuery: IPromQLQuery = { ...queryData, [name]: value };

			handleSetQueryItemData(queryIndex, EQueryType.PROM, newQuery);
		},
		[handleSetQueryItemData, queryIndex, queryData],
	);

	const handleDisable = useCallback(() => {
		const newQuery: IPromQLQuery = {
			...queryData,
			disabled: !queryData.disabled,
		};

		handleSetQueryItemData(queryIndex, EQueryType.PROM, newQuery);
	}, [handleSetQueryItemData, queryData, queryIndex]);

	return (
		<QueryHeader
			name={queryData?.name}
			disabled={queryData?.disabled}
			onDisable={handleDisable}
			onDelete={handleRemoveQuery}
			deletable={deletable}
		>
			<div style={{ marginBottom: '0.5rem' }}>
				<Input
					onChange={handleUpdateQuery}
					size="md"
					name="query"
					defaultValue={queryData?.query}
					prefix={<InputPrefixLabel text="PromQL Query" />}
					placeholder="e.g. sum(rate(http_requests_total[5m])) by (service)"
					testId="promql-query-input"
				/>
			</div>

			<div style={{ marginBottom: '0.5rem' }}>
				<Input
					onChange={handleUpdateQuery}
					size="md"
					name="legend"
					defaultValue={queryData?.legend}
					prefix={<InputPrefixLabel text="Legend Format" />}
					placeholder="Write legend format"
					testId="promql-legend-input"
				/>
			</div>
		</QueryHeader>
	);
}

export default PromQLQueryBuilder;
