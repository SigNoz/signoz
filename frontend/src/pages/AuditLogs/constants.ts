import { TelemetrytypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { TableColumnDef } from 'components/TanStackTableView';

import { AuditLog } from './types';

export const COLUMN_MIN_WIDTH = 192;

export const COLUMN_STATIC_OPTIONS: Pick<
	TableColumnDef<AuditLog>,
	'enableMove' | 'enableResize' | 'enableRemove' | 'canBeHidden'
> = {
	enableMove: true,
	enableResize: true,
	enableRemove: false,
	canBeHidden: false,
};

export const AUDIT_FIELD = {
	PRINCIPAL_EMAIL: 'signoz.principal.email',
	PRINCIPAL_TYPE: 'signoz.principal.type',
	OUTCOME: 'signoz.audit.outcome',
	EVENT_NAME: 'event_name',
	RESOURCE_KIND: 'signoz.resource.kind',
	RESOURCE_ID: 'signoz.resource.id',
} as const;

/** Fields whose column header has a filter. */
export const FILTERABLE_AUDIT_COLUMNS: ReadonlySet<string> = new Set([
	AUDIT_FIELD.PRINCIPAL_EMAIL,
	AUDIT_FIELD.EVENT_NAME,
	AUDIT_FIELD.RESOURCE_KIND,
]);

export const AUDIT_FIELD_KEYS_CONFIG = {
	source: TelemetrytypesSourceDTO.audit,
};
