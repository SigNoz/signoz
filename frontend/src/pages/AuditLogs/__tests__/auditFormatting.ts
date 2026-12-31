import { TelemetryFieldKey } from 'api/v5/v5';
import { LOCALSTORAGE } from 'constants/localStorage';
import { LogViewMode } from 'container/OptionsMenu/types';

interface StoredAuditFormatting {
	format?: LogViewMode;
	maxLines?: number;
	selectColumns?: TelemetryFieldKey[];
}

export function seedAuditFormatting(formatting: StoredAuditFormatting): void {
	localStorage.setItem(
		LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS,
		JSON.stringify(formatting),
	);
}

export function readAuditFormatting(): StoredAuditFormatting {
	return JSON.parse(
		localStorage.getItem(LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS) || '{}',
	);
}
