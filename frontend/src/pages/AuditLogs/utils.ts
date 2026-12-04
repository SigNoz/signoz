import { upperFirst } from 'lodash-es';
import { getLogFieldValue } from 'lib/logs/flatLogData';
import { getRowBackgroundColor } from 'components/Logs/LogStateIndicator/getRowBackgroundColor';
import { getLogIndicatorType } from 'components/Logs/LogStateIndicator/utils';

import { TelemetryFieldKey } from 'api/v5/v5';
import { IField } from 'types/api/logs/fields';
import { ILog } from 'types/api/logs/log';
import { coerceToString } from 'utils/stringUtils';

import { AuditLog, AuditOutcome, AuditPrincipalType } from './types';

export const EMPTY_VALUE = '—';

// ILog will converge on the audit row shape, which removes this cast. Until then audit
// rows lack its camelCase and *_string fields; the row views read only id, timestamp,
// body, severity and the selected fields.
export function asLogRow(log: AuditLog): ILog {
	return log as unknown as ILog;
}

// Undoes asLogRow. Only for rows the log row views hand back, which are the same
// objects asLogRow was given. ILog will converge to AuditLog, can be removed then
export function asAuditLog(row: ILog): AuditLog {
	return row as object as AuditLog;
}

export function getOutcome(log: AuditLog): AuditOutcome {
	return log.attributes['signoz.audit.outcome'];
}

export function getRowHoverColor(isDarkMode: boolean, log: AuditLog): string {
	return getRowBackgroundColor(isDarkMode, getLogIndicatorType(asLogRow(log)));
}

export function getPrincipalEmail(log: AuditLog): string {
	return log.attributes['signoz.principal.email'] || EMPTY_VALUE;
}

export function isServiceAccount(log: AuditLog): boolean {
	return (
		log.attributes['signoz.principal.type'] === AuditPrincipalType.SERVICE_ACCOUNT
	);
}

export function getAuditFieldDisplay(
	log: AuditLog,
	name: string,
	isBodyJsonEnabled: boolean,
): string {
	const value = getLogFieldValue(asLogRow(log), name, isBodyJsonEnabled);
	return value === undefined || value === null
		? EMPTY_VALUE
		: coerceToString(value);
}

export function toRawFields(columns: TelemetryFieldKey[]): IField[] {
	return columns.map(({ name }) => ({ name, type: '', dataType: '' }));
}

export function getColumnHeader(fieldName: string): string {
	return fieldName.split(/[._]/).filter(Boolean).map(upperFirst).join(' ');
}
