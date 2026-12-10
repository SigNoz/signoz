import { RuletypesRowMatchDTO } from 'api/generated/services/sigNoz.schemas';

import { ICompositeMetricQuery } from './compositeQuery';
import { Labels } from './def';

// this list must exactly match with the backend
export enum AlertTypes {
	ANOMALY_BASED_ALERT = 'ANOMALY_BASED_ALERT',
	METRICS_BASED_ALERT = 'METRIC_BASED_ALERT',
	LOGS_BASED_ALERT = 'LOGS_BASED_ALERT',
	TRACES_BASED_ALERT = 'TRACES_BASED_ALERT',
	EXCEPTIONS_BASED_ALERT = 'EXCEPTIONS_BASED_ALERT',
	AI_TRACES_BASED_ALERT = 'AI_TRACES_BASED_ALERT',
}

export interface RuleThreshold {
	name: string;
	target: number;
	op: string;
	channels: string[];
	targetUnit: string;
}

export interface BasicThreshold extends RuleThreshold {
	matchType: string;
}

export interface TableThreshold extends RuleThreshold {
	rows: RuletypesRowMatchDTO;
}

// kind must match compositeQuery.panelType: basic on graph, table on table, value on value
export type RuleThresholds =
	| { kind: 'basic'; spec: BasicThreshold[] }
	| { kind: 'table'; spec: TableThreshold[] }
	| { kind: 'value'; spec: RuleThreshold[] };

export interface PostableAlertRuleV2 {
	schemaVersion: string;
	id?: string;
	alert: string;
	alertType?: AlertTypes;
	ruleType?: string;
	condition: {
		thresholds?: RuleThresholds;
		compositeQuery: ICompositeMetricQuery;
		selectedQueryName?: string;
		selectedColumnName?: string;
		alertOnAbsent?: boolean;
		absentFor?: number;
		requireMinPoints?: boolean;
		requiredNumPoints?: number;
		seasonality?: string;
	};
	evaluation?: {
		kind?: 'rolling' | 'cumulative';
		spec?: {
			evalWindow?: string;
			frequency?: string;
			schedule?: {
				type?: 'hourly' | 'daily' | 'monthly';
				minute?: number;
				hour?: number;
				day?: number;
			};
			timezone?: string;
		};
	};
	labels?: Labels;
	annotations?: {
		description: string;
		summary: string;
	};
	notificationSettings?: {
		groupBy?: string[];
		renotify?: {
			enabled: boolean;
			interval?: string;
			alertStates?: string[];
		};
		usePolicy?: boolean;
	};
	state?: string;
	disabled?: boolean;
}

export const NEW_ALERT_SCHEMA_VERSION = 'v2alpha1';
