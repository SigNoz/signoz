import { AuditLog, AuditOutcome, AuditPrincipalType } from '../AuditLogs.types';

export function buildAuditLog(overrides: Partial<AuditLog> = {}): AuditLog {
	return {
		id: 'log-1',
		timestamp: 1_700_000_000_000_000_000,
		date: '2023-11-14T22:13:20Z',
		body: 'alice@acme.com (user-001) created dashboard (dash-001)',
		event_name: 'signoz.audit.create',
		severity_number: 9,
		severity_text: 'INFO',
		trace_id: '',
		span_id: '',
		trace_flags: 0,
		attributes: {
			'signoz.audit.action_category': 'configuration_change',
			'signoz.audit.outcome': AuditOutcome.SUCCESS,
			'signoz.audit.verb': 'create',
			'signoz.organization.id': 'org-001',
			'signoz.principal.id': 'user-001',
			'signoz.principal.type': AuditPrincipalType.USER,
			'signoz.principal.email': 'alice@acme.com',
		},
		resource: {
			attributes: {
				'service.name': 'signoz',
				'signoz.resource.kind': 'dashboard',
				'signoz.resource.id': 'dash-001-abcdef-123456',
			},
		},
		scope: { name: 'signoz.audit', version: '1', attributes: {} },
		...overrides,
	};
}
