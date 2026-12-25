import type {
	GatewaytypesIngestionKeyDTO,
	GatewaytypesLimitConfigDTO,
	GatewaytypesLimitDTO,
	GatewaytypesLimitValueDTO,
	RenderErrorResponseDTO,
} from 'api/generated/services/sigNoz.schemas';
import { isAxiosError } from 'axios';
import { SOMETHING_WENT_WRONG } from 'constants/api';
import { QueryParams } from 'constants/query';
import { initialQueryMeterWithType } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { INITIAL_ALERT_THRESHOLD_STATE } from 'container/CreateAlert/context/constants';
import { EvaluationWindowPreset } from 'container/CreateAlert/context/resolveUrlAlertPrefill';
import { AlertThresholdMatchType } from 'container/CreateAlert/context/types';
import dayjs, { type Dayjs } from 'dayjs';
import type { NotificationInstance } from 'hooks/useNotifications';
import { cloneDeep, isNil } from 'lodash-es';
import { MeterAggregateOperator } from 'types/common/queryBuilder';

import { COUNT_MULTIPLIER } from './constants';
import type {
	CountUnit,
	LimitFormValues,
	LimitWindow,
	LimitWindowValues,
	SignalConfig,
} from './types';

const BYTES_PER_GIB = 1024 ** 3;

const MIN_NAME_LENGTH = 6;

const LIMIT_WINDOWS: LimitWindow[] = ['day', 'second'];

export const disabledDate = (current: Dayjs): boolean =>
	// Disable all dates before today
	current.isBefore(dayjs().endOf('day'));

export const validateKeyName = (name: string): string | true => {
	if (!name) {
		return 'Please enter Name';
	}
	return (
		name.length >= MIN_NAME_LENGTH ||
		`Name must be at least ${MIN_NAME_LENGTH} characters`
	);
};

export const showErrorNotification = (
	notifications: NotificationInstance,
	err: Error,
): void => {
	notifications.error({
		message: err.message || SOMETHING_WENT_WRONG,
		description: isAxiosError<RenderErrorResponseDTO>(err)
			? err.response?.data?.error?.message
			: undefined,
	});
};

export const countToUnit = (
	count: number,
): { value: number; unit: CountUnit } => {
	if (
		count >= COUNT_MULTIPLIER.billion ||
		count / COUNT_MULTIPLIER.million >= 1000
	) {
		return { value: count / COUNT_MULTIPLIER.billion, unit: 'billion' };
	}
	if (
		count >= COUNT_MULTIPLIER.million ||
		count / COUNT_MULTIPLIER.thousand >= 1000
	) {
		return { value: count / COUNT_MULTIPLIER.million, unit: 'million' };
	}
	if (count >= COUNT_MULTIPLIER.thousand) {
		return { value: count / COUNT_MULTIPLIER.thousand, unit: 'thousand' };
	}
	// Default to million for small numbers
	return { value: count / COUNT_MULTIPLIER.million, unit: 'million' };
};

const bytesToGib = (size: number | null | undefined): number =>
	(size ?? 0) / BYTES_PER_GIB;

const toWindowValues = (
	limit?: GatewaytypesLimitValueDTO,
): LimitWindowValues => {
	const { value, unit } = countToUnit(limit?.count ?? 0);
	return {
		enabled: !isNil(limit?.size) || !isNil(limit?.count),
		size: bytesToGib(limit?.size),
		count: value,
		countUnit: unit,
	};
};

export const toLimitFormValues = (
	config?: GatewaytypesLimitConfigDTO,
): LimitFormValues => ({
	day: toWindowValues(config?.day),
	second: toWindowValues(config?.second),
});

/**
 * A window that is off is left out of the config. One that is on with an empty
 * field is a limit of 0.
 */
export const toLimitConfig = (
	values: LimitFormValues,
	{ usesCount }: SignalConfig,
): GatewaytypesLimitConfigDTO => {
	const config: GatewaytypesLimitConfigDTO = {};
	LIMIT_WINDOWS.forEach((window) => {
		const { enabled, size, count, countUnit } = values[window];
		if (!enabled) {
			return;
		}
		config[window] = usesCount
			? { count: (count ?? 0) * COUNT_MULTIPLIER[countUnit] }
			: { size: Math.round((size ?? 0) * BYTES_PER_GIB) };
	});
	return config;
};

export const getCreateAlertUrl = (
	apiKey: GatewaytypesIngestionKeyDTO,
	signal: SignalConfig,
	limit?: GatewaytypesLimitDTO,
): string => {
	const { name, metricName, yAxisUnit, thresholdUnit } = signal;

	// Size signals store the limit in bytes but the user entered GiB; pass the GiB
	// value so the threshold reads "400 GiB" while the chart Y-axis stays in bytes.
	const thresholdValue = signal.usesCount
		? (limit?.config?.day?.count ?? 0)
		: bytesToGib(limit?.config?.day?.size);

	const [baseQuery] = initialQueryMeterWithType.builder.queryData;
	const query = {
		...initialQueryMeterWithType,
		unit: yAxisUnit,
		builder: {
			...initialQueryMeterWithType.builder,
			queryData: [
				{
					...baseQuery,
					aggregations: [
						{
							...baseQuery.aggregations?.[0],
							metricName,
							timeAggregation: MeterAggregateOperator.INCREASE,
							spaceAggregation: MeterAggregateOperator.SUM,
						},
					],
					filter: {
						expression: `signoz.workspace.key.id='${apiKey.id}'`,
					},
				},
			],
		},
	};

	const thresholds = cloneDeep(INITIAL_ALERT_THRESHOLD_STATE.thresholds);
	thresholds[0].thresholdValue = thresholdValue;
	thresholds[0].unit = thresholdUnit;

	const keyName = apiKey.name?.trim() || name;
	const ruleName = `[ingestion][${name}] ${keyName} has exceeded daily ingestion limit`;

	// Declare the metering prefill explicitly: "in total" + the meter window.
	const params = [
		[QueryParams.compositeQuery, JSON.stringify(query)],
		[QueryParams.thresholds, JSON.stringify(thresholds)],
		[QueryParams.ruleName, ruleName],
		[QueryParams.yAxisUnit, yAxisUnit],
		[QueryParams.matchType, AlertThresholdMatchType.IN_TOTAL],
		[QueryParams.evaluationWindowPreset, EvaluationWindowPreset.METER],
	]
		.map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
		.join('&');

	return `${ROUTES.ALERTS_NEW}?${params}`;
};
