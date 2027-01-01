import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { dataSourceForAlertType } from 'constants/alerts';
import { initialQueryBuilderFormValuesMap } from 'constants/queryBuilder';
import { buildInitialAlertDef } from 'container/CreateAlert/context/utils';
import { mapQueryDataFromApi } from 'lib/newQueryBuilder/queryBuilderMappers/mapQueryDataFromApi';
import { unfoldAISlot } from 'lib/query/builderSlot';
import { AlertTypes } from 'types/api/alerts/alertTypes';
import { ICompositeMetricQuery } from 'types/api/alerts/compositeQuery';
import { Query } from 'types/api/queryBuilder/queryBuilderData';
import { EQueryType } from 'types/common/dashboard';

export function sanitizeDefaultAlertQuery(
	query: Query,
	alertType: RuletypesAlertTypeDTO | undefined,
): Query {
	if (query.builder.queryData.length === 0) {
		const dataSource = dataSourceForAlertType(alertType);
		query.builder.queryData.push(initialQueryBuilderFormValuesMap[dataSource]);
	}
	return query;
}

/** A saved AI traces rule comes back as a builder query; the editor holds it in the AI slot. */
export function getEditAlertQuery(
	compositeQuery: ICompositeMetricQuery,
	alertType: AlertTypes,
): Query {
	const query = mapQueryDataFromApi(compositeQuery);
	if (
		query.queryType === EQueryType.QUERY_BUILDER &&
		!query.clickhouse_sql.some(({ query: sql }) => sql)
	) {
		const template =
			buildInitialAlertDef(alertType).condition.compositeQuery.chQueries?.A;
		if (template?.query) {
			query.clickhouse_sql = [{ ...template }];
		}
	}
	return alertType === AlertTypes.AI_TRACES_BASED_ALERT
		? unfoldAISlot(query)
		: query;
}
