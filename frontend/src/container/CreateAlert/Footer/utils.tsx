import { RuletypesRuleTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { UniversalYAxisUnit } from 'components/YAxisUnitSelector/types';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { mapQueryDataToApi } from 'lib/newQueryBuilder/queryBuilderMappers/mapQueryDataToApi';
import { foldAISlot } from 'lib/query/builderSlot';
import {
	AlertTypes,
	BasicThreshold,
	PostableAlertRuleV2,
	RuleThreshold,
	RuleThresholds,
} from 'types/api/alerts/alertTypes';
import { EQueryType } from 'types/common/dashboard';
import { compositeQueryToQueryEnvelope } from 'utils/compositeQueryToQueryEnvelope';

import { normalizeOperator } from '../context/conditionNormalizers';
import {
	AdvancedOptionsState,
	AlertThresholdOperator,
	AlertThresholdState,
	EvaluationWindowState,
	NotificationSettingsState,
} from '../context/types';
import { BuildCreateAlertRulePayloadArgs } from './types';

// Get formatted time/unit pairs for create alert api payload
export function getFormattedTimeValue(timeValue: number, unit: string): string {
	const unitMap: Record<string, string> = {
		[UniversalYAxisUnit.SECONDS]: 's',
		[UniversalYAxisUnit.MINUTES]: 'm',
		[UniversalYAxisUnit.HOURS]: 'h',
		[UniversalYAxisUnit.DAYS]: 'd',
	};
	return `${timeValue}${unitMap[unit]}`;
}

// Validate create alert api payload
export function validateCreateAlertState(
	args: BuildCreateAlertRulePayloadArgs,
): string | null {
	const { alertType, basicAlertState, thresholdState, notificationSettings } =
		args;

	// Validate alert name
	if (!basicAlertState.name) {
		return 'Please enter an alert name';
	}

	if (
		basicAlertState.panelType === PANEL_TYPES.TABLE &&
		!thresholdState.selectedColumnName
	) {
		return 'Please select the column the thresholds compare';
	}

	// Validate threshold state if routing policies is not enabled
	for (let i = 0; i < thresholdState.thresholds.length; i++) {
		const threshold = thresholdState.thresholds[i];
		if (!threshold.label) {
			return 'Please enter a label for each threshold';
		}
		if (
			alertType === AlertTypes.ANOMALY_BASED_ALERT &&
			!(Number(threshold.thresholdValue) > 0)
		) {
			return 'Please enter a deviation greater than 0';
		}
		// this runs during render, so a throw here takes down the whole page
		if (!notificationSettings.routingPolicies && !threshold.channels?.length) {
			return 'Please select at least one channel for each threshold or enable routing policies';
		}
	}

	return null;
}

// Get notification settings props for create alert api payload
export function getNotificationSettingsProps(
	notificationSettings: NotificationSettingsState,
): PostableAlertRuleV2['notificationSettings'] {
	const notificationSettingsProps: PostableAlertRuleV2['notificationSettings'] =
		{
			groupBy: notificationSettings.multipleNotifications || [],
			usePolicy: notificationSettings.routingPolicies,
			renotify: {
				enabled: notificationSettings.reNotification.enabled,
				interval: getFormattedTimeValue(
					notificationSettings.reNotification.value,
					notificationSettings.reNotification.unit,
				),
				alertStates: notificationSettings.reNotification.conditions,
			},
		};

	return notificationSettingsProps;
}

// Get alert on absent props for create alert api payload
export function getAlertOnAbsentProps(
	advancedOptions: AdvancedOptionsState,
): Partial<PostableAlertRuleV2['condition']> {
	if (advancedOptions.sendNotificationIfDataIsMissing.enabled) {
		return {
			alertOnAbsent: true,
			absentFor: advancedOptions.sendNotificationIfDataIsMissing.toleranceLimit,
		};
	}
	return {
		alertOnAbsent: false,
	};
}

// Get enforce minimum datapoints props for create alert api payload
export function getEnforceMinimumDatapointsProps(
	advancedOptions: AdvancedOptionsState,
): Partial<PostableAlertRuleV2['condition']> {
	if (advancedOptions.enforceMinimumDatapoints.enabled) {
		return {
			requireMinPoints: true,
			requiredNumPoints:
				advancedOptions.enforceMinimumDatapoints.minimumDatapoints,
		};
	}
	return {
		requireMinPoints: false,
	};
}

// Get evaluation props for create alert api payload
export function getEvaluationProps(
	evaluationWindow: EvaluationWindowState,
	advancedOptions: AdvancedOptionsState,
): PostableAlertRuleV2['evaluation'] {
	const frequency = getFormattedTimeValue(
		advancedOptions.evaluationCadence.default.value,
		advancedOptions.evaluationCadence.default.timeUnit,
	);

	if (
		evaluationWindow.windowType === 'rolling' &&
		evaluationWindow.timeframe !== 'custom'
	) {
		return {
			kind: evaluationWindow.windowType,
			spec: {
				evalWindow: evaluationWindow.timeframe,
				frequency,
			},
		};
	}

	if (
		evaluationWindow.windowType === 'rolling' &&
		evaluationWindow.timeframe === 'custom'
	) {
		return {
			kind: evaluationWindow.windowType,
			spec: {
				evalWindow: getFormattedTimeValue(
					Number(evaluationWindow.startingAt.number),
					evaluationWindow.startingAt.unit,
				),
				frequency,
			},
		};
	}

	// Only cumulative window type left now
	if (evaluationWindow.timeframe === 'currentHour') {
		return {
			kind: evaluationWindow.windowType,
			spec: {
				schedule: {
					type: 'hourly',
					minute: Number(evaluationWindow.startingAt.number),
				},
				frequency,
				timezone: evaluationWindow.startingAt.timezone,
			},
		};
	}

	if (evaluationWindow.timeframe === 'currentDay') {
		// time is in the format of "HH:MM:SS"
		const [hour, minute] = evaluationWindow.startingAt.time.split(':');
		return {
			kind: evaluationWindow.windowType,
			spec: {
				schedule: {
					type: 'daily',
					hour: Number(hour),
					minute: Number(minute),
				},
				frequency,
				timezone: evaluationWindow.startingAt.timezone,
			},
		};
	}

	if (evaluationWindow.timeframe === 'currentMonth') {
		// time is in the format of "HH:MM:SS"
		const [hour, minute] = evaluationWindow.startingAt.time.split(':');
		return {
			kind: evaluationWindow.windowType,
			spec: {
				schedule: {
					type: 'monthly',
					day: Number(evaluationWindow.startingAt.number),
					hour: Number(hour),
					minute: Number(minute),
				},
				frequency,
				timezone: evaluationWindow.startingAt.timezone,
			},
		};
	}

	return {
		kind: evaluationWindow.windowType,
		spec: {
			evalWindow: evaluationWindow.timeframe,
			frequency,
		},
	};
}

export function buildRuleThresholds(
	thresholdState: AlertThresholdState,
	panelType: PANEL_TYPES,
): RuleThresholds {
	const spec: RuleThreshold[] = thresholdState.thresholds.map((threshold) => ({
		name: threshold.label,
		target: parseFloat(threshold.thresholdValue.toString()),
		op: thresholdState.operator,
		channels: threshold.channels,
		targetUnit: threshold.unit,
	}));

	switch (panelType) {
		case PANEL_TYPES.TABLE:
			return {
				kind: 'table',
				spec: spec.map((threshold) => ({
					...threshold,
					rows: thresholdState.rows,
				})),
			};
		case PANEL_TYPES.VALUE:
			return { kind: 'value', spec };
		default:
			return {
				kind: 'basic',
				spec: spec.map((threshold) => ({
					...threshold,
					matchType: thresholdState.matchType,
				})),
			};
	}
}

// Build Create Threshold Alert Rule Payload
export function buildCreateThresholdAlertRulePayload(
	args: BuildCreateAlertRulePayloadArgs,
): PostableAlertRuleV2 {
	const {
		alertType,
		basicAlertState,
		thresholdState,
		evaluationWindow,
		advancedOptions,
		notificationSettings,
		query: authoredQuery,
	} = args;
	const query = foldAISlot(authoredQuery);
	const { panelType } = basicAlertState;

	const compositeQuery = compositeQueryToQueryEnvelope({
		builderQueries: {
			...mapQueryDataToApi(query.builder.queryData, 'queryName').data,
			...mapQueryDataToApi(query.builder.queryFormulas, 'queryName').data,
			...mapQueryDataToApi(query.builder.queryTraceOperator, 'queryName').data,
		},
		promQueries: mapQueryDataToApi(query.promql, 'name').data,
		chQueries: mapQueryDataToApi(query.clickhouse_sql, 'name').data,
		queryType: query.queryType,
		panelType,
		unit: basicAlertState.yAxisUnit,
	});

	const thresholds = buildRuleThresholds(thresholdState, panelType);

	// Alert on absent data
	const alertOnAbsentProps = getAlertOnAbsentProps(advancedOptions);

	// a table row or a value cell is one point, so the series-only fields stay off the scalar panels
	const seriesConditionProps: Partial<PostableAlertRuleV2['condition']> =
		panelType === PANEL_TYPES.TIME_SERIES
			? {
					selectedQueryName: thresholdState.selectedQuery,
					...getEnforceMinimumDatapointsProps(advancedOptions),
				}
			: {};
	const tableConditionProps: Partial<PostableAlertRuleV2['condition']> =
		panelType === PANEL_TYPES.TABLE
			? { selectedColumnName: thresholdState.selectedColumnName }
			: {};

	// Notification settings
	const notificationSettingsProps =
		getNotificationSettingsProps(notificationSettings);

	// Evaluation
	const evaluationProps = getEvaluationProps(evaluationWindow, advancedOptions);

	let ruleType: string = RuletypesRuleTypeDTO.threshold_rule;
	if (query.queryType === EQueryType.PROM) {
		ruleType = 'promql_rule';
	}

	return {
		alert: basicAlertState.name,
		ruleType,
		alertType,
		condition: {
			thresholds,
			compositeQuery,
			...seriesConditionProps,
			...tableConditionProps,
			...alertOnAbsentProps,
		},
		evaluation: evaluationProps,
		labels: basicAlertState.labels,
		annotations: {
			description: notificationSettings.description,
			summary: notificationSettings.description,
		},
		notificationSettings: notificationSettingsProps,
		schemaVersion: 'v2alpha1',
	};
}

// Build Create Anomaly Alert Rule Payload
export function buildCreateAnomalyAlertRulePayload(
	args: BuildCreateAlertRulePayloadArgs,
): PostableAlertRuleV2 {
	const { thresholdState } = args;
	const payload = buildCreateThresholdAlertRulePayload(args);

	// Targets are literal z-scores: "below N deviations" fires under -N.
	// A target unit would rescale the z-score, so it is always cleared.
	const sign =
		normalizeOperator(thresholdState.operator) === AlertThresholdOperator.IS_BELOW
			? -1
			: 1;
	const basicThresholds =
		payload.condition.thresholds?.kind === 'basic'
			? payload.condition.thresholds.spec
			: [];
	const thresholds: BasicThreshold[] = basicThresholds.map((threshold) => ({
		...threshold,
		target: sign * Math.abs(threshold.target),
		targetUnit: '',
	}));

	return {
		...payload,
		ruleType: RuletypesRuleTypeDTO.anomaly_rule,
		alertType: AlertTypes.METRICS_BASED_ALERT,
		condition: {
			...payload.condition,
			thresholds: { kind: 'basic', spec: thresholds },
			seasonality: thresholdState.seasonality,
		},
	};
}

export function buildCreateAlertRulePayload(
	args: BuildCreateAlertRulePayloadArgs,
): PostableAlertRuleV2 {
	return args.alertType === AlertTypes.ANOMALY_BASED_ALERT
		? buildCreateAnomalyAlertRulePayload(args)
		: buildCreateThresholdAlertRulePayload(args);
}
