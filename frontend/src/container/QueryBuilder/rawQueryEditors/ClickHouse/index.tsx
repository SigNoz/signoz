import { Plus, SolidAlertTriangle, SolidInfoCircle } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { EQueryType } from 'types/common/dashboard';
import DOCLINKS from 'utils/docLinks';

import { QueryButton } from 'container/QueryBuilder/rawQueryEditors/styles';
import ClickHouseQueryBuilder from 'container/QueryBuilder/rawQueryEditors/ClickHouse/query';

import 'container/QueryBuilder/rawQueryEditors/ClickHouse/ClickHouse.styles.scss';

interface ClickHouseQueryContainerProps {
	panelType?: PANEL_TYPES;
	supportsDrilldown?: boolean;
}

function ClickHouseQueryContainer({
	panelType,
	supportsDrilldown = false,
}: ClickHouseQueryContainerProps): JSX.Element | null {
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

			{supportsDrilldown && (
				<div className="info-banner-wrapper">
					<Callout
						color="warning"
						size="sm"
						icon={<SolidAlertTriangle />}
						testId="clickhouse-drilldown-notice"
					>
						<span>
							<span className="translate-safe">
								{panelType === PANEL_TYPES.TABLE
									? 'Breakout by, View in Logs/Traces, and Filter are unavailable in ClickHouse Query mode. Switch to Query Builder to use table interactivity. '
									: 'Breakout by and View in Logs/Traces are unavailable in ClickHouse Query mode. Switch to Query Builder to use panel drilldown. '}
							</span>
							<Callout.Link href={DOCLINKS.DASHBOARD_INTERACTIVITY} target="_blank">
								Learn more
							</Callout.Link>
						</span>
					</Callout>
				</div>
			)}

			{currentQuery.clickhouse_sql.map((q, idx) => (
				<ClickHouseQueryBuilder
					key={q.name}
					queryIndex={idx}
					deletable={currentQuery.clickhouse_sql.length > 1}
					queryData={q}
				/>
			))}
			<QueryButton
				onClick={addQueryHandler}
				icon={<Plus size="md" />}
				style={{ margin: '0.4rem 1rem' }}
			>
				Query
			</QueryButton>
		</>
	);
}

export default ClickHouseQueryContainer;
