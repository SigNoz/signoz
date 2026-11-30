import { TelemetryFieldKey } from 'api/v5/v5';

const column = (
	name: string,
	fieldContext: TelemetryFieldKey['fieldContext'],
): TelemetryFieldKey => ({
	name,
	signal: 'logs',
	fieldContext,
	fieldDataType: fieldContext === 'log' ? '' : 'string',
	isIndexed: false,
});

export const AUDIT_FIELD_KEYS: TelemetryFieldKey[] = [
	column('timestamp', 'log'),
	column('signoz.principal.email', 'attribute'),
	column('event_name', 'log'),
	column('signoz.resource.kind', 'resource'),
	column('signoz.resource.id', 'resource'),
	column('signoz.audit.outcome', 'attribute'),
	column('body', 'log'),
];
