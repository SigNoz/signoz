import { Plus } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { IPromQLQuery } from 'types/api/queryBuilder/queryBuilderData';
import { EQueryType } from 'types/common/dashboard';

import PromQLQueryBuilder from 'container/QueryBuilder/rawQueryEditors/PromQL/query';

function PromQLQueryContainer(): JSX.Element | null {
	const { addNewQueryItem, currentQuery } = useQueryBuilder();

	const addQueryHandler = (): void => {
		addNewQueryItem(EQueryType.PROM);
	};

	return (
		<>
			{currentQuery.promql.map((q: IPromQLQuery, idx: number): JSX.Element => (
				<PromQLQueryBuilder
					key={q.name}
					deletable={currentQuery.promql.length > 1}
					queryIndex={idx}
					queryData={q}
				/>
			))}
			<div style={{ margin: '0.4rem 1rem' }}>
				<Button
					variant="outlined"
					color="secondary"
					size="md"
					onClick={addQueryHandler}
					prefix={<Plus size="md" />}
				>
					Query
				</Button>
			</div>
		</>
	);
}

export default PromQLQueryContainer;
