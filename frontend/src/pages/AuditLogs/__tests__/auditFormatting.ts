import { LOCALSTORAGE } from 'constants/localStorage';
import { LogViewMode } from 'container/OptionsMenu/types';

interface StoredAuditFormatting {
	format?: LogViewMode;
	maxLines?: number;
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
