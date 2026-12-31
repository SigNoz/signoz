import { UniversalYAxisUnit } from 'components/YAxisUnitSelector/types';
import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import {
	initialQueriesMap,
	initialQueryAIWithType,
} from 'constants/queryBuilder';
import {
	INITIAL_ADVANCED_OPTIONS_STATE,
	INITIAL_ALERT_STATE,
	INITIAL_ALERT_THRESHOLD_STATE,
	INITIAL_EVALUATION_WINDOW_STATE,
	INITIAL_NOTIFICATION_SETTINGS_STATE,
} from 'container/CreateAlert/context/constants';
import {
	AdvancedOptionsState,
	AlertThresholdOperator,
	EvaluationWindowState,
	NotificationSettingsState,
	Seasonality,
} from 'container/CreateAlert/context/types';
import { createMockAlertContextState } from 'container/CreateAlert/EvaluationSettings/__tests__/testUtils';
import { AlertTypes } from 'types/api/alerts/alertTypes';
import { toPostableRuleDTO } from 'types/api/alerts/convert';
import { EQueryType } from 'types/common/dashboard';

import { FALLBACK_NOTIFICATION_BODY } from '../../NotificationSettings/NotificationBody/constants';
import { BuildCreateAlertRulePayloadArgs } from '../types';
import {
	buildCreateAlertRulePayload,
	buildCreateThresholdAlertRulePayload,
	getAlertOnAbsentProps,
	getEnforceMinimumDatapointsProps,
	getEvaluationProps,
	getFormattedTimeValue,
	getNotificationSettingsProps,
	validateCreateAlertState,
} from '../utils';

describe('Footer utils', () => {
	describe('getFormattedTimeValue', () => {
		it('for 60 seconds', () => {
			expect(getFormattedTimeValue(60, UniversalYAxisUnit.SECONDS)).toBe('60s');
		});
		it('for 60 minutes', () => {
			expect(getFormattedTimeValue(60, UniversalYAxisUnit.MINUTES)).toBe('60m');
		});
		it('for 60 hours', () => {
			expect(getFormattedTimeValue(60, UniversalYAxisUnit.HOURS)).toBe('60h');
		});
		it('for 60 days', () => {
			expect(getFormattedTimeValue(60, UniversalYAxisUnit.DAYS)).toBe('60d');
		});
	});

	describe('validateCreateAlertState', () => {
		const args: BuildCreateAlertRulePayloadArgs = {
			alertType: AlertTypes.METRICS_BASED_ALERT,
			basicAlertState: INITIAL_ALERT_STATE,
			thresholdState: INITIAL_ALERT_THRESHOLD_STATE,
			advancedOptions: INITIAL_ADVANCED_OPTIONS_STATE,
			evaluationWindow: INITIAL_EVALUATION_WINDOW_STATE,
			notificationSettings: INITIAL_NOTIFICATION_SETTINGS_STATE,
			query: initialQueriesMap.metrics,
			isTemplateEnabled: false,
		};

		it('when alert name is not provided', () => {
			expect(validateCreateAlertState(args)).toBeDefined();
			expect(validateCreateAlertState(args)).toBe('Please enter an alert name');
		});

		it('when threshold label is not provided', () => {
			const currentArgs: BuildCreateAlertRulePayloadArgs = {
				...args,
				basicAlertState: {
					...args.basicAlertState,
					name: 'test name',
				},
				thresholdState: {
					...args.thresholdState,
					thresholds: [
						{
							...args.thresholdState.thresholds[0],
							label: '',
						},
					],
				},
			};
			expect(validateCreateAlertState(currentArgs)).toBeDefined();
			expect(validateCreateAlertState(currentArgs)).toBe(
				'Please enter a label for each threshold',
			);
		});

		it('when threshold channels are not provided', () => {
			const currentArgs: BuildCreateAlertRulePayloadArgs = {
				...args,
				basicAlertState: {
					...args.basicAlertState,
					name: 'test name',
				},
			};
			expect(validateCreateAlertState(currentArgs)).toBeDefined();
			expect(validateCreateAlertState(currentArgs)).toBe(
				'Please select at least one channel for each threshold or enable routing policies',
			);
		});

		it.each([
			['', 'Please enter a deviation greater than 0'],
			[0, 'Please enter a deviation greater than 0'],
			[-2, 'Please enter a deviation greater than 0'],
			['2.5', null],
		])('when the anomaly deviation is %p', (thresholdValue, expected) => {
			const currentArgs: BuildCreateAlertRulePayloadArgs = {
				...args,
				alertType: AlertTypes.ANOMALY_BASED_ALERT,
				basicAlertState: { ...args.basicAlertState, name: 'test name' },
				thresholdState: {
					...args.thresholdState,
					thresholds: [
						{
							...args.thresholdState.thresholds[0],
							thresholdValue: thresholdValue as number,
						},
					],
				},
				notificationSettings: {
					...args.notificationSettings,
					routingPolicies: true,
				},
			};
			expect(validateCreateAlertState(currentArgs)).toBe(expected);
		});

		it('when threshold channels are not provided but routing policies are enabled', () => {
			const currentArgs: BuildCreateAlertRulePayloadArgs = {
				...args,
				basicAlertState: {
					...args.basicAlertState,
					name: 'test name',
				},
				notificationSettings: {
					...args.notificationSettings,
					routingPolicies: true,
				},
			};
			expect(validateCreateAlertState(currentArgs)).toBeNull();
		});

		it('when threshold channels are provided', () => {
			const currentArgs: BuildCreateAlertRulePayloadArgs = {
				...args,
				basicAlertState: {
					...args.basicAlertState,
					name: 'test name',
				},
				thresholdState: {
					...args.thresholdState,
					thresholds: [
						{
							...args.thresholdState.thresholds[0],
							channels: ['test channel'],
						},
					],
				},
			};
			expect(validateCreateAlertState(currentArgs)).toBeNull();
		});

		it('when threshold channels are null', () => {
			const currentArgs: BuildCreateAlertRulePayloadArgs = {
				...args,
				basicAlertState: {
					...args.basicAlertState,
					name: 'test name',
				},
				thresholdState: {
					...args.thresholdState,
					thresholds: [
						{
							...args.thresholdState.thresholds[0],
							channels: null as unknown as string[],
						},
					],
				},
			};
			expect(validateCreateAlertState(currentArgs)).toBe(
				'Please select at least one channel for each threshold or enable routing policies',
			);
		});
	});

	describe('getNotificationSettingsProps', () => {
		it('when initial notification settings are provided', () => {
			const notificationSettings = INITIAL_NOTIFICATION_SETTINGS_STATE;
			const props = getNotificationSettingsProps(notificationSettings, true);
			expect(props).toBeDefined();
			expect(props).toStrictEqual({
				notificationBody: '',
				includeSamples: false,
				groupBy: [],
				renotify: {
					enabled: false,
					interval: '30m',
					alertStates: [],
				},
				usePolicy: false,
			});
		});
	});

	it('renotification is enabled', () => {
		const notificationSettings: NotificationSettingsState = {
			...INITIAL_NOTIFICATION_SETTINGS_STATE,
			reNotification: {
				enabled: true,
				value: 30,
				unit: UniversalYAxisUnit.MINUTES,
				conditions: ['firing'],
			},
		};
		const props = getNotificationSettingsProps(notificationSettings, true);
		expect(props).toBeDefined();
		expect(props).toStrictEqual({
			notificationBody: '',
			includeSamples: false,
			groupBy: [],
			renotify: {
				enabled: true,
				interval: '30m',
				alertStates: ['firing'],
			},
			usePolicy: false,
		});
	});

	it('routing policies are enabled', () => {
		const notificationSettings: NotificationSettingsState = {
			...INITIAL_NOTIFICATION_SETTINGS_STATE,
			routingPolicies: true,
		};
		const props = getNotificationSettingsProps(notificationSettings, true);
		expect(props).toBeDefined();
		expect(props).toStrictEqual({
			notificationBody: '',
			includeSamples: false,
			groupBy: [],
			renotify: {
				enabled: false,
				interval: '30m',
				alertStates: [],
			},
			usePolicy: true,
		});
	});

	it('group by notifications are provided', () => {
		const notificationSettings: NotificationSettingsState = {
			...INITIAL_NOTIFICATION_SETTINGS_STATE,
			multipleNotifications: ['test group'],
		};
		const props = getNotificationSettingsProps(notificationSettings, true);
		expect(props).toBeDefined();
		expect(props).toStrictEqual({
			notificationBody: '',
			includeSamples: false,
			groupBy: ['test group'],
			renotify: {
				enabled: false,
				interval: '30m',
				alertStates: [],
			},
			usePolicy: false,
		});
	});

	describe('getAlertOnAbsentProps', () => {
		it('when alert on absent is disabled', () => {
			const advancedOptions: AdvancedOptionsState = {
				...INITIAL_ADVANCED_OPTIONS_STATE,
				sendNotificationIfDataIsMissing: {
					enabled: false,
					toleranceLimit: 0,
					timeUnit: UniversalYAxisUnit.MINUTES,
				},
			};
			const props = getAlertOnAbsentProps(advancedOptions);
			expect(props).toBeDefined();
			expect(props).toStrictEqual({
				alertOnAbsent: false,
			});
		});

		it('when alert on absent is enabled', () => {
			const advancedOptions: AdvancedOptionsState = {
				...INITIAL_ADVANCED_OPTIONS_STATE,
				sendNotificationIfDataIsMissing: {
					enabled: true,
					toleranceLimit: 13,
					timeUnit: UniversalYAxisUnit.MINUTES,
				},
			};
			const props = getAlertOnAbsentProps(advancedOptions);
			expect(props).toBeDefined();
			expect(props).toStrictEqual({
				alertOnAbsent: true,
				absentFor: 13,
			});
		});
	});

	describe('getEnforceMinimumDatapointsProps', () => {
		it('when enforce minimum datapoints is disabled', () => {
			const advancedOptions: AdvancedOptionsState = {
				...INITIAL_ADVANCED_OPTIONS_STATE,
				enforceMinimumDatapoints: {
					enabled: false,
					minimumDatapoints: 0,
				},
			};
			const props = getEnforceMinimumDatapointsProps(advancedOptions);
			expect(props).toBeDefined();
			expect(props).toStrictEqual({
				requireMinPoints: false,
			});
		});

		it('when enforce minimum datapoints is enabled', () => {
			const advancedOptions: AdvancedOptionsState = {
				...INITIAL_ADVANCED_OPTIONS_STATE,
				enforceMinimumDatapoints: {
					enabled: true,
					minimumDatapoints: 12,
				},
			};
			const props = getEnforceMinimumDatapointsProps(advancedOptions);
			expect(props).toBeDefined();
			expect(props).toStrictEqual({
				requireMinPoints: true,
				requiredNumPoints: 12,
			});
		});
	});

	describe('getEvaluationProps', () => {
		const advancedOptions: AdvancedOptionsState = {
			...INITIAL_ADVANCED_OPTIONS_STATE,
			evaluationCadence: {
				...INITIAL_ADVANCED_OPTIONS_STATE.evaluationCadence,
				mode: 'default',
				default: {
					value: 12,
					timeUnit: UniversalYAxisUnit.MINUTES,
				},
			},
		};

		it('for rolling window with non-custom timeframe', () => {
			const evaluationWindow: EvaluationWindowState = {
				...INITIAL_EVALUATION_WINDOW_STATE,
				windowType: 'rolling',
				timeframe: '5m0s',
			};
			const props = getEvaluationProps(evaluationWindow, advancedOptions);
			expect(props).toBeDefined();
			expect(props).toStrictEqual({
				kind: 'rolling',
				spec: {
					evalWindow: '5m0s',
					frequency: '12m',
				},
			});
		});

		it('for rolling window with custom timeframe', () => {
			const evaluationWindow: EvaluationWindowState = {
				...INITIAL_EVALUATION_WINDOW_STATE,
				windowType: 'rolling',
				timeframe: 'custom',
				startingAt: {
					...INITIAL_EVALUATION_WINDOW_STATE.startingAt,
					number: '13',
					unit: UniversalYAxisUnit.MINUTES,
				},
			};
			const props = getEvaluationProps(evaluationWindow, advancedOptions);
			expect(props).toBeDefined();
			expect(props).toStrictEqual({
				kind: 'rolling',
				spec: {
					evalWindow: '13m',
					frequency: '12m',
				},
			});
		});

		it('for cumulative window with current hour', () => {
			const evaluationWindow: EvaluationWindowState = {
				...INITIAL_EVALUATION_WINDOW_STATE,
				windowType: 'cumulative',
				timeframe: 'currentHour',
				startingAt: {
					...INITIAL_EVALUATION_WINDOW_STATE.startingAt,
					number: '14',
					timezone: 'UTC',
				},
			};
			const props = getEvaluationProps(evaluationWindow, advancedOptions);
			expect(props).toBeDefined();
			expect(props).toStrictEqual({
				kind: 'cumulative',
				spec: {
					schedule: { type: 'hourly', minute: 14 },
					frequency: '12m',
					timezone: 'UTC',
				},
			});
		});

		it('for cumulative window with current day', () => {
			const evaluationWindow: EvaluationWindowState = {
				...INITIAL_EVALUATION_WINDOW_STATE,
				windowType: 'cumulative',
				timeframe: 'currentDay',
				startingAt: {
					...INITIAL_EVALUATION_WINDOW_STATE.startingAt,
					time: '15:43:00',
					timezone: 'UTC',
				},
			};
			const props = getEvaluationProps(evaluationWindow, advancedOptions);
			expect(props).toBeDefined();
			expect(props).toStrictEqual({
				kind: 'cumulative',
				spec: {
					schedule: { type: 'daily', hour: 15, minute: 43 },
					frequency: '12m',
					timezone: 'UTC',
				},
			});
		});

		it('for cumulative window with current month', () => {
			const evaluationWindow: EvaluationWindowState = {
				...INITIAL_EVALUATION_WINDOW_STATE,
				windowType: 'cumulative',
				timeframe: 'currentMonth',
				startingAt: {
					...INITIAL_EVALUATION_WINDOW_STATE.startingAt,
					number: '17',
					timezone: 'UTC',
					time: '16:34:00',
				},
			};
			const props = getEvaluationProps(evaluationWindow, advancedOptions);
			expect(props).toBeDefined();
			expect(props).toStrictEqual({
				kind: 'cumulative',
				spec: {
					schedule: { type: 'monthly', day: 17, hour: 16, minute: 34 },
					frequency: '12m',
					timezone: 'UTC',
				},
			});
		});
	});

	describe('buildCreateThresholdAlertRulePayload', () => {
		const mockCreateAlertContextState = createMockAlertContextState();
		const INITIAL_BUILD_CREATE_ALERT_RULE_PAYLOAD_ARGS: BuildCreateAlertRulePayloadArgs =
			{
				basicAlertState: mockCreateAlertContextState.alertState,
				thresholdState: mockCreateAlertContextState.thresholdState,
				advancedOptions: mockCreateAlertContextState.advancedOptions,
				evaluationWindow: mockCreateAlertContextState.evaluationWindow,
				notificationSettings: mockCreateAlertContextState.notificationSettings,
				query: initialQueriesMap.metrics,
				alertType: mockCreateAlertContextState.alertType,
				isTemplateEnabled: false,
			};

		it('verify buildCreateThresholdAlertRulePayload', () => {
			const props = buildCreateThresholdAlertRulePayload(
				INITIAL_BUILD_CREATE_ALERT_RULE_PAYLOAD_ARGS,
			);
			expect(props).toBeDefined();
			expect(props).toStrictEqual({
				alert: '',
				alertType: 'METRIC_BASED_ALERT',
				annotations: {
					description:
						'This alert is fired when the defined metric (current value: {{$value}}) crosses the threshold ({{$threshold}})',
					summary:
						'This alert is fired when the defined metric (current value: {{$value}}) crosses the threshold ({{$threshold}})',
				},
				condition: {
					alertOnAbsent: false,
					compositeQuery: {
						builderQueries: undefined,
						chQueries: undefined,
						panelType: 'graph',
						promQueries: undefined,
						queries: [
							{
								spec: {
									aggregations: [
										{
											metricName: '',
											reduceTo: undefined,
											spaceAggregation: 'sum',
											temporality: undefined,
											timeAggregation: 'avg',
										},
									],
									bucketOptions: undefined,
									disabled: false,
									filter: {
										expression: '',
									},
									functions: undefined,
									groupBy: undefined,
									having: undefined,
									legend: undefined,
									limit: undefined,
									name: 'A',
									offset: undefined,
									order: undefined,
									selectFields: undefined,
									signal: 'metrics',
									source: '',
									stepInterval: null,
								},
								type: 'builder_query',
							},
						],
						queryType: 'builder',
						unit: undefined,
					},
					requireMinPoints: false,
					selectedQueryName: 'A',
					thresholds: {
						kind: 'basic',
						spec: [
							{
								channels: [],
								matchType: 'at_least_once',
								name: 'critical',
								op: 'above',
								target: 0,
								targetUnit: '',
							},
						],
					},
				},
				evaluation: {
					kind: 'rolling',
					spec: {
						evalWindow: '5m0s',
						frequency: '1m',
					},
				},
				labels: {},
				notificationSettings: {
					notificationBody: FALLBACK_NOTIFICATION_BODY,
					includeSamples: false,
					groupBy: [],
					renotify: {
						enabled: false,
						interval: '30m',
						alertStates: [],
					},
					usePolicy: false,
				},
				ruleType: 'threshold_rule',
				schemaVersion: 'v2alpha1',
			});
		});

		it('verify for promql query type', () => {
			const currentArgs: BuildCreateAlertRulePayloadArgs = {
				...INITIAL_BUILD_CREATE_ALERT_RULE_PAYLOAD_ARGS,
				query: {
					...INITIAL_BUILD_CREATE_ALERT_RULE_PAYLOAD_ARGS.query,
					queryType: EQueryType.PROM,
				},
			};
			const props = buildCreateThresholdAlertRulePayload(currentArgs);
			expect(props).toBeDefined();
			expect(props.condition.compositeQuery.queryType).toBe('promql');
			expect(props.ruleType).toBe('promql_rule');
		});

		describe('for an AI traces alert', () => {
			const aiArgs: BuildCreateAlertRulePayloadArgs = {
				...INITIAL_BUILD_CREATE_ALERT_RULE_PAYLOAD_ARGS,
				alertType: AlertTypes.AI_TRACES_BASED_ALERT,
				query: {
					...initialQueriesMap.traces,
					queryType: EQueryType.AI_QUERY_BUILDER,
					builder: { ...initialQueriesMap.traces.builder, queryData: [] },
					builder_ai_query: initialQueryAIWithType.builder_ai_query,
				},
			};

			it('sends the AI slot as builder_ai_query envelopes under the builder query type', () => {
				const props = buildCreateThresholdAlertRulePayload(aiArgs);
				const { compositeQuery } = props.condition;

				expect(compositeQuery.queryType).toBe(EQueryType.QUERY_BUILDER);
				expect(compositeQuery.queries).toHaveLength(1);
				expect(compositeQuery.queries?.[0]).toMatchObject({
					type: 'builder_ai_query',
					spec: { name: 'A', signal: 'traces' },
				});
				expect(props.alertType).toBe(AlertTypes.AI_TRACES_BASED_ALERT);
				expect(props.ruleType).toBe('threshold_rule');
				expect(props.condition.selectedQueryName).toBe(
					aiArgs.thresholdState.selectedQuery,
				);
			});

			it('keeps the AI alert type in the posted rule', () => {
				const dto = toPostableRuleDTO(buildCreateThresholdAlertRulePayload(aiArgs));

				expect(dto.alertType).toBe(RuletypesAlertTypeDTO.AI_TRACES_BASED_ALERT);
			});
		});

		// Backward compatibility: a rule loaded with a legacy op/matchType
		// serialization ("1", ">", "eq", "above_or_equal", ...) must round-trip
		// back to the backend unchanged when the user hasn't touched those
		// fields. If the submit payload silently rewrites them, existing rules
		// would drift away from their persisted form on every edit.
		it.each([
			['numeric', '1', '1'],
			['symbol', '>', 'at_least_once'],
			['literal', 'above', 'at_least_once'],
			['short', 'eq', 'avg'],
			['inclusive', 'above_or_equal', 'at_least_once'],
		])(
			'round-trips %s op/matchType unchanged through the submit payload (%s / %s)',
			(_desc, op, matchType) => {
				const args: BuildCreateAlertRulePayloadArgs = {
					...INITIAL_BUILD_CREATE_ALERT_RULE_PAYLOAD_ARGS,
					thresholdState: {
						...INITIAL_BUILD_CREATE_ALERT_RULE_PAYLOAD_ARGS.thresholdState,
						operator: op,
						matchType,
					},
				};
				const props = buildCreateThresholdAlertRulePayload(args);
				expect(props.condition.thresholds?.spec[0].op).toBe(op);
				expect(props.condition.thresholds?.spec[0].matchType).toBe(matchType);
			},
		);
	});

	describe('buildCreateAlertRulePayload', () => {
		const mockCreateAlertContextState = createMockAlertContextState();
		const thresholdState = mockCreateAlertContextState.thresholdState;
		const anomalyArgs: BuildCreateAlertRulePayloadArgs = {
			basicAlertState: mockCreateAlertContextState.alertState,
			thresholdState: {
				...thresholdState,
				seasonality: Seasonality.DAILY,
				thresholds: [
					{ ...thresholdState.thresholds[0], thresholdValue: 3, unit: 'ms' },
				],
			},
			advancedOptions: mockCreateAlertContextState.advancedOptions,
			evaluationWindow: {
				...mockCreateAlertContextState.evaluationWindow,
				windowType: 'rolling',
				timeframe: '1h0m0s',
			},
			notificationSettings: mockCreateAlertContextState.notificationSettings,
			query: initialQueriesMap.metrics,
			alertType: AlertTypes.ANOMALY_BASED_ALERT,
			isTemplateEnabled: false,
		};

		it('builds a v2alpha1 anomaly rule with a rolling window', () => {
			const props = buildCreateAlertRulePayload(anomalyArgs);
			expect(props.ruleType).toBe('anomaly_rule');
			expect(props.alertType).toBe(AlertTypes.METRICS_BASED_ALERT);
			expect(props.schemaVersion).toBe('v2alpha1');
			expect(props.condition.seasonality).toBe('daily');
			expect(props.condition.thresholds?.spec[0]).toMatchObject({
				target: 3,
				targetUnit: '',
			});
			expect(props.evaluation).toStrictEqual({
				kind: 'rolling',
				spec: { evalWindow: '1h0m0s', frequency: '1m' },
			});
		});

		it.each([
			[AlertThresholdOperator.IS_BELOW, -3],
			['2', -3],
			[AlertThresholdOperator.IS_ABOVE, 3],
			[AlertThresholdOperator.ABOVE_BELOW, 3],
		])('signs the z-score target for operator %s', (operator, target) => {
			const props = buildCreateAlertRulePayload({
				...anomalyArgs,
				thresholdState: { ...anomalyArgs.thresholdState, operator },
			});
			expect(props.condition.thresholds?.spec[0].target).toBe(target);
			expect(props.condition.thresholds?.spec[0].op).toBe(operator);
		});

		it('signs every anomaly severity the same way', () => {
			const props = buildCreateAlertRulePayload({
				...anomalyArgs,
				thresholdState: {
					...anomalyArgs.thresholdState,
					operator: AlertThresholdOperator.IS_BELOW,
					thresholds: [
						{ ...anomalyArgs.thresholdState.thresholds[0], thresholdValue: 3 },
						{
							...anomalyArgs.thresholdState.thresholds[0],
							id: 'warning',
							label: 'warning',
							thresholdValue: 2,
						},
					],
				},
			});
			expect(
				props.condition.thresholds?.spec.map(({ name, target }) => [name, target]),
			).toStrictEqual([
				['critical', -3],
				['warning', -2],
			]);
		});

		it('builds a threshold rule for other alert types', () => {
			const props = buildCreateAlertRulePayload({
				...anomalyArgs,
				alertType: AlertTypes.METRICS_BASED_ALERT,
			});
			expect(props.ruleType).toBe('threshold_rule');
			expect(props.condition.seasonality).toBeUndefined();
		});
	});

	describe('notification templates', () => {
		const build = (
			settings: Partial<typeof INITIAL_NOTIFICATION_SETTINGS_STATE>,
			isTemplateEnabled: boolean,
		): ReturnType<typeof buildCreateThresholdAlertRulePayload> =>
			buildCreateThresholdAlertRulePayload({
				alertType: AlertTypes.METRICS_BASED_ALERT,
				basicAlertState: INITIAL_ALERT_STATE,
				thresholdState: INITIAL_ALERT_THRESHOLD_STATE,
				advancedOptions: INITIAL_ADVANCED_OPTIONS_STATE,
				evaluationWindow: INITIAL_EVALUATION_WINDOW_STATE,
				notificationSettings: {
					...INITIAL_NOTIFICATION_SETTINGS_STATE,
					...settings,
				},
				query: initialQueriesMap.metrics,
				isTemplateEnabled,
			});

		it('keeps the message in both annotations and still sends the body with templates off', () => {
			const payload = build(
				{ description: 'Checkout is down', notificationBody: 'Default body' },
				false,
			);

			expect(payload.annotations).toStrictEqual({
				description: 'Checkout is down',
				summary: 'Checkout is down',
			});
			expect(payload.notificationSettings).toMatchObject({
				notificationBody: 'Default body',
			});
		});

		it.each([undefined, '', '  '])(
			'falls back to a built-in body with templates off when the body is %j',
			(notificationBody) => {
				const payload = build({ notificationBody }, false);

				expect(payload.notificationSettings).toMatchObject({
					notificationBody: FALLBACK_NOTIFICATION_BODY,
				});
			},
		);

		it('sends an empty body as is with templates on, where the form can fix it', () => {
			expect(build({}, true).notificationSettings).toMatchObject({
				notificationBody: '',
			});
		});

		it('sends the body and no annotations for a new rule with templates on', () => {
			const payload = build(
				{ notificationBody: '$labels.service.name is down', includeSamples: true },
				true,
			);

			expect(payload.annotations).toBeUndefined();
			expect(payload.notificationSettings).toMatchObject({
				notificationBody: '$labels.service.name is down',
				includeSamples: true,
			});
		});

		it('drops the summary and description of a loaded rule', () => {
			const payload = build(
				{ description: 'Old message', notificationBody: 'New body' },
				true,
			);

			expect(payload.annotations).toBeUndefined();
		});
	});
});
