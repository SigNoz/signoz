import { seeded, type WorkerLayer } from '../kit';
import { seedAuditLogs, type SeederAuditLog } from '../telemetry';

export const EVENT_COUNT = 120;
export const PAGE_SIZE = 100;
const STEP_MS = 5_000;
const FAILURE_EVERY = 4;

export interface AuditSeed {
	/** Every event carries it as its principal email. */
	email: string;
	total: number;
	failures: number;
}

export const eventBody = (email: string, index: number): string =>
	`${email} event-${String(index).padStart(3, '0')}`;

export const principalFilter = (email: string): string =>
	`signoz.principal.email = '${email}'`;

export const isFailure = (index: number): boolean =>
	index % FAILURE_EVERY === FAILURE_EVERY - 1;

export function buildWorkerAuditLogs(
	email: string,
	now = Date.now(),
): SeederAuditLog[] {
	return Array.from({ length: EVENT_COUNT }, (_, index) => {
		const failed = isFailure(index);
		return {
			timestamp: new Date(now - index * STEP_MS).toISOString(),
			body: eventBody(email, index),
			event_name: 'signoz.audit.update',
			severity_text: failed ? 'ERROR' : 'INFO',
			resources: {
				'service.name': 'signoz',
				'signoz.resource.kind': 'dashboard',
				'signoz.resource.id': `${email}-dash-${index}`,
			},
			attributes: {
				'signoz.audit.verb': 'update',
				'signoz.audit.outcome': failed ? 'failure' : 'success',
				'signoz.audit.action_category': 'configuration_change',
				'signoz.principal.id': `${email}-id`,
				'signoz.principal.email': email,
				'signoz.principal.type': 'user',
			},
		};
	});
}

/**
 * No teardown: the seeder cannot delete by marker, and additive rows under a
 * unique principal are invisible to every spec that filters by its own.
 */
export const withAuditSeed: WorkerLayer<{ auditSeed: AuditSeed }> = seeded(
	'auditSeed',
	async ({ page, workerIndex }) => {
		const email = `e2e-audit-w${workerIndex}-${Date.now()}@e2e.test`;
		await seedAuditLogs(page.request, buildWorkerAuditLogs(email));
		return {
			email,
			total: EVENT_COUNT,
			failures: Math.floor(EVENT_COUNT / FAILURE_EVERY),
		};
	},
);
