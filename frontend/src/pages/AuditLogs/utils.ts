import { getBodyDisplay } from 'lib/logs/logBody';
import { getRowBackgroundColor } from 'components/Logs/LogStateIndicator/getRowBackgroundColor';
import { getLogIndicatorType } from 'components/Logs/LogStateIndicator/utils';

import { ILog } from 'types/api/logs/log';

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

export function getEventName(log: AuditLog): string {
	return log.event_name || EMPTY_VALUE;
}

export function getResourceName(log: AuditLog): string {
	return log.resource['signoz.resource.kind'] || EMPTY_VALUE;
}

export function getResourceId(log: AuditLog): string {
	return log.resource['signoz.resource.id'] || EMPTY_VALUE;
}

export function truncateId(id: string, head = 4, tail = 4): string {
	if (id === EMPTY_VALUE || id.length <= head + tail + 1) {
		return id;
	}
	return `${id.slice(0, head)}…${id.slice(-tail)}`;
}

export function getBody(log: AuditLog): string {
	return getBodyDisplay(log.body) || EMPTY_VALUE;
}

export function getVerb(log: AuditLog): string {
	return log.attributes['signoz.audit.verb'] || EMPTY_VALUE;
}
