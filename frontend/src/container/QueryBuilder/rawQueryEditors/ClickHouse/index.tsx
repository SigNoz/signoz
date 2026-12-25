import { Button } from 'antd';
import { Plus, SolidInfoCircle } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { EQueryType } from 'types/common/dashboard';
import DOCLINKS from 'utils/docLinks';

import ClickHouseQueryBuilder from 'container/QueryBuilder/rawQueryEditors/ClickHouse/query';

import 'container/QueryBuilder/rawQueryEditors/ClickHouse/ClickHouse.styles.scss';
import styles from 'container/QueryBuilder/rawQueryEditors/rawQueryEditors.module.scss';

function ClickHouseQueryContainer(): JSX.Element | null {
	const { currentQuery, addNewQueryItem } = useQueryBuilder();
	const addQueryHandler = (): void => {
		addNewQueryItem(EQueryType.CLICKHOUSE);
	};

	return (
		<>
			<div className="info-banner-wrapper">
				<Callout color="primary" size="sm" icon={<SolidInfoCircle />}>
					<span>
						<Callout.Link href={DOCLINKS.QUERY_CLICKHOUSE_TRACES} target="_blank">
							Learn to write faster, optimized queries
						</Callout.Link>
						{' · Using AI? '}
						<Callout.Link href={DOCLINKS.AGENT_SKILL_INSTALL} target="_blank">
							Install the SigNoz ClickHouse query agent skill
						</Callout.Link>
					</span>
				</Callout>
			</div>

			{currentQuery.clickhouse_sql.map((q, idx) => (
				<ClickHouseQueryBuilder
					key={q.name}
					queryIndex={idx}
					deletable={currentQuery.clickhouse_sql.length > 1}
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

export default ClickHouseQueryContainer;
