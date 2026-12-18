import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { AlertTypes } from 'types/api/alerts/alertTypes';

/** Anomaly rules are saved as metric rules, so they take the metric default. */
export const TEMPLATE_ALERT_TYPE: Record<AlertTypes, RuletypesAlertTypeDTO> = {
	[AlertTypes.METRICS_BASED_ALERT]: RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
	[AlertTypes.ANOMALY_BASED_ALERT]: RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
	[AlertTypes.LOGS_BASED_ALERT]: RuletypesAlertTypeDTO.LOGS_BASED_ALERT,
	[AlertTypes.TRACES_BASED_ALERT]: RuletypesAlertTypeDTO.TRACES_BASED_ALERT,
	[AlertTypes.EXCEPTIONS_BASED_ALERT]:
		RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT,
	[AlertTypes.AI_TRACES_BASED_ALERT]:
		RuletypesAlertTypeDTO.AI_TRACES_BASED_ALERT,
};
