import { initialQueriesMap } from 'constants/queryBuilder';
import { unfoldAISlot } from 'lib/query/builderSlot';
import { cloneDeep } from 'lodash-es';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { EQueryType } from 'types/common/dashboard';

import {
	hasAlertQueryChanged,
	toAlertQueryView,
} from '../alertAssistantContext';

const metricsQuery = initialQueriesMap.metrics;
const [metricsQueryData] = metricsQuery.builder.queryData;
const [logsQueryData] = initialQueriesMap.logs.builder.queryData;

function withFilter(expression: string): Query {
	return {
		...metricsQuery,
		builder: {
			...metricsQuery.builder,
			queryData: [{ ...metricsQueryData, filter: { expression } }],
		},
	};
}

function withFormula(expression: string): Query {
	return {
		...metricsQuery,
		builder: {
			...metricsQuery.builder,
			queryFormulas: [
				{ queryName: 'F1', expression, disabled: false, legend: '' },
			],
		},
	};
}

function withPromql(query: string): Query {
	return {
		...metricsQuery,
		queryType: EQueryType.PROM,
		promql: [{ name: 'A', query, legend: '', disabled: false }],
	};
}

function withClickhouse(query: string): Query {
	return {
		...metricsQuery,
		queryType: EQueryType.CLICKHOUSE,
		clickhouse_sql: [{ name: 'A', query, legend: '', disabled: false }],
	};
}

describe('alertAssistantContext', () => {
	it('sends the query the preview ran, with its signal and unit', () => {
		const view = toAlertQueryView(metricsQuery, 'ms');

		expect(view).toMatchObject({
			key: 'alert_query',
			shape: 'timeseries',
			signal: 'metrics',
			unit: 'ms',
			focused: true,
			query: { requestType: 'time_series' },
		});
		expect(view.query?.compositeQuery).toStrictEqual({
			queries: [expect.objectContaining({ type: 'builder_query' })],
		});
	});

	it('sends an AI traces query with the traces signal', () => {
		const view = toAlertQueryView(
			unfoldAISlot(initialQueriesMap.traces),
			undefined,
		);

		expect(view.signal).toBe('traces');
		expect(view.query?.compositeQuery).toMatchObject({
			queries: [{ type: 'builder_ai_query' }],
		});
	});

	it('leaves out the signal when the queries mix signals or are not builder queries, and an empty unit', () => {
		const mixed: Query = {
			...metricsQuery,
			builder: {
				...metricsQuery.builder,
				queryData: [metricsQueryData, { ...logsQueryData, queryName: 'B' }],
			},
		};
		const promql: Query = { ...metricsQuery, queryType: EQueryType.PROM };

		expect(toAlertQueryView(mixed, '').signal).toBeUndefined();
		expect(toAlertQueryView(mixed, '').unit).toBeUndefined();
		expect(toAlertQueryView(promql, undefined).signal).toBeUndefined();
	});

	it.each<[string, Query, Query]>([
		['formula', withFormula('A * 100'), withFormula('A * 1000')],
		['PromQL', withPromql('up'), withPromql('up == 0')],
		['ClickHouse', withClickhouse('SELECT 1'), withClickhouse('SELECT 2')],
	])('counts a changed %s query as an edit', (_type, saved, edited) => {
		expect(hasAlertQueryChanged(saved, cloneDeep(saved))).toBe(false);
		expect(hasAlertQueryChanged(saved, edited)).toBe(true);
	});

	it('counts a changed filter as an edit, and a copy of the same query as none', () => {
		const saved = withFilter("service.name = 'checkout'");

		expect(
			hasAlertQueryChanged(saved, withFilter("service.name = 'checkout'")),
		).toBe(false);
		expect(hasAlertQueryChanged(saved, withFilter("service.name = 'cart'"))).toBe(
			true,
		);
	});
});
