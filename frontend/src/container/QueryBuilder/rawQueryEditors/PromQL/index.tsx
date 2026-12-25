import { Button } from 'antd';
import { Plus } from '@signozhq/icons';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { IPromQLQuery } from 'types/api/queryBuilder/queryBuilderData';
import { EQueryType } from 'types/common/dashboard';

import PromQLQueryBuilder from 'container/QueryBuilder/rawQueryEditors/PromQL/query';
import styles from 'container/QueryBuilder/rawQueryEditors/rawQueryEditors.module.scss';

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
			<Button
				className={styles.queryButton}
				onClick={addQueryHandler}
				icon={<Plus size="md" />}
				style={{ margin: '0.4rem 1rem' }}
			>
				Query
			</Button>
		</>
	);
}

export default PromQLQueryContainer;
