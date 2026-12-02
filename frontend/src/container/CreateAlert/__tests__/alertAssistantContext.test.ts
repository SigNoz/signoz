import { initialQueriesMap } from 'constants/queryBuilder';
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
		expect(toAlertQueryView(promql).signal).toBeUndefined();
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
