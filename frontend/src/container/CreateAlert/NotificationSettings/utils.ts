import { getActiveBuilder } from 'lib/query/builderSlot';
import type { MetricRangePayloadProps } from 'types/api/metrics/getQueryRange';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { EQueryType } from 'types/common/dashboard';

export function isExpressionQueryType(
	queryType: Query['queryType'] | undefined,
): boolean {
	return queryType === EQueryType.PROM || queryType === EQueryType.CLICKHOUSE;
}

export function canFetchExpressionQueryLabels(query: Query): boolean {
	if (query.queryType === EQueryType.PROM) {
		return Boolean(query.promql?.[0]?.query);
	}
	if (query.queryType === EQueryType.CLICKHOUSE) {
		return Boolean(query.clickhouse_sql?.[0]?.query);
	}
	return false;
}

export function getBuilderGroupByKeys(query: Query): string[] {
	const { queryData } = getActiveBuilder(query);
	const allGroupBys = (queryData ?? []).reduce<string[]>((acc, item) => {
		const groupByKeys = item.groupBy?.map((groupBy) => groupBy.key) || [];
		return [...acc, ...groupByKeys];
	}, []);
	return [...new Set(allGroupBys)];
}

function addLabelKeys(target: Set<string>, keys: Iterable<string>): void {
	for (const key of keys) {
		if (key) {
			target.add(key);
		}
	}
}

function isSyntheticQueryNameLabel(
	metric: Record<string, string>,
	queryName: string,
): boolean {
	const metricKeys = Object.keys(metric);
	return (
		metricKeys.length === 1 &&
		metricKeys[0] === queryName &&
		metric[queryName] === queryName
	);
}

export function getLabelKeysFromQueryRangePayload(
	payload: MetricRangePayloadProps | undefined,
): string[] {
	const keys = new Set<string>();
	const newResults = payload?.data?.newResult?.data?.result;

	newResults?.forEach((queryResult) => {
		queryResult.series?.forEach((series) => {
			addLabelKeys(keys, Object.keys(series.labels ?? {}));
		});
		queryResult.table?.columns?.forEach((column) => {
			if (!column.isValueColumn) {
				addLabelKeys(keys, [column.name]);
			}
		});
	});

	if (keys.size > 0) {
		return [...keys];
	}

	payload?.data?.result?.forEach((series) => {
		const metric = series.metric ?? {};
		if (!isSyntheticQueryNameLabel(metric, series.queryName)) {
			addLabelKeys(keys, Object.keys(metric));
		}
	});

	return [...keys];
}
