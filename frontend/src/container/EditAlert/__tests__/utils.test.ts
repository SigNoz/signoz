import { PANEL_TYPES } from 'constants/queryBuilder';
import { INITIAL_ALERT_THRESHOLD_STATE } from 'container/CreateAlert/context/constants';
import { createMockAlertContextState } from 'container/CreateAlert/EvaluationSettings/__tests__/testUtils';
import { buildCreateThresholdAlertRulePayload } from 'container/CreateAlert/Footer/utils';
import { AlertTypes } from 'types/api/alerts/alertTypes';
import { ICompositeMetricQuery } from 'types/api/alerts/compositeQuery';
import { QueryEnvelope } from 'types/api/v5/queryRange';
import { EQueryType } from 'types/common/dashboard';
import { DataSource } from 'types/common/queryBuilder';

import { getEditAlertQuery } from '../utils';

const savedQuery = (
	type: 'builder_query' | 'builder_ai_query',
): ICompositeMetricQuery => ({
	queryType: EQueryType.QUERY_BUILDER,
	panelType: PANEL_TYPES.TIME_SERIES,
	unit: undefined,
	queries: [
		{
			type,
			spec: {
				name: 'A',
				signal: 'traces',
				aggregations: [{ expression: 'count()' }],
			},
		} as QueryEnvelope,
	],
});

describe('getEditAlertQuery', () => {
	it.each([
		[AlertTypes.LOGS_BASED_ALERT, 'signoz_logs.distributed_logs_v2'],
		[AlertTypes.TRACES_BASED_ALERT, 'signoz_traces.distributed_signoz_index_v3'],
	] as const)(
		'provides the ClickHouse template for a saved %s builder alert',
		(alertType, table) => {
			const query = getEditAlertQuery(savedQuery('builder_query'), alertType);

			expect(query.queryType).toBe(EQueryType.QUERY_BUILDER);
			expect(query.clickhouse_sql[0]?.query).toContain(table);
		},
	);

	it('keeps a saved ClickHouse query instead of the template', () => {
		const spec = { name: 'A', query: 'SELECT 42', disabled: false, legend: '' };
		const query = getEditAlertQuery(
			{
				...savedQuery('builder_query'),
				queryType: EQueryType.CLICKHOUSE,
				queries: [{ type: 'clickhouse_sql', spec }],
			},
			AlertTypes.TRACES_BASED_ALERT,
		);

		expect(query.clickhouse_sql).toStrictEqual([spec]);
	});

	it('opens a saved AI traces alert in the AI slot', () => {
		const query = getEditAlertQuery(
			savedQuery('builder_ai_query'),
			AlertTypes.AI_TRACES_BASED_ALERT,
		);

		expect(query.queryType).toBe(EQueryType.AI_QUERY_BUILDER);
		expect(query.builder.queryData).toHaveLength(0);
		expect(query.builder_ai_query?.queryData[0]).toMatchObject({
			queryName: 'A',
			dataSource: DataSource.TRACES,
		});
	});

	it('opens a saved traces alert unchanged', () => {
		const query = getEditAlertQuery(
			savedQuery('builder_query'),
			AlertTypes.TRACES_BASED_ALERT,
		);

		expect(query.queryType).toBe(EQueryType.QUERY_BUILDER);
		expect(query.builder.queryData[0].queryName).toBe('A');
		expect(query.builder_ai_query).toBeUndefined();
	});

	it('saves an unchanged AI traces alert back as builder_ai_query envelopes', () => {
		const state = createMockAlertContextState();
		const payload = buildCreateThresholdAlertRulePayload({
			alertType: AlertTypes.AI_TRACES_BASED_ALERT,
			basicAlertState: state.alertState,
			thresholdState: INITIAL_ALERT_THRESHOLD_STATE,
			advancedOptions: state.advancedOptions,
			evaluationWindow: state.evaluationWindow,
			notificationSettings: state.notificationSettings,
			query: getEditAlertQuery(
				savedQuery('builder_ai_query'),
				AlertTypes.AI_TRACES_BASED_ALERT,
			),
		});

		expect(payload.condition.compositeQuery.queryType).toBe(
			EQueryType.QUERY_BUILDER,
		);
		expect(payload.condition.compositeQuery.queries).toStrictEqual([
			expect.objectContaining({
				type: 'builder_ai_query',
				spec: expect.objectContaining({ name: 'A', signal: 'traces' }),
			}),
		]);
	});
});
