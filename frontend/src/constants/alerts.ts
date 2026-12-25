import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { AlertTypes } from 'types/api/alerts/alertTypes';
import { DataSource } from 'types/common/queryBuilder';

export const ALERTS_DATA_SOURCE_MAP: Record<AlertTypes, DataSource> = {
	[AlertTypes.ANOMALY_BASED_ALERT]: DataSource.METRICS,
	[AlertTypes.METRICS_BASED_ALERT]: DataSource.METRICS,
	[AlertTypes.LOGS_BASED_ALERT]: DataSource.LOGS,
	[AlertTypes.TRACES_BASED_ALERT]: DataSource.TRACES,
	[AlertTypes.EXCEPTIONS_BASED_ALERT]: DataSource.TRACES,
	[AlertTypes.AI_TRACES_BASED_ALERT]: DataSource.TRACES,
};

/** How long a rule loaded on row hover opens without a second request. */
export const RULE_STALE_TIME_MS = 10_000;

export function dataSourceForAlertType(
	alertType: RuletypesAlertTypeDTO | undefined,
): DataSource {
	switch (alertType) {
		case RuletypesAlertTypeDTO.LOGS_BASED_ALERT:
			return DataSource.LOGS;
		case RuletypesAlertTypeDTO.TRACES_BASED_ALERT:
		case RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT:
		case RuletypesAlertTypeDTO.AI_TRACES_BASED_ALERT:
			return DataSource.TRACES;
		default:
			return DataSource.METRICS;
	}
}
