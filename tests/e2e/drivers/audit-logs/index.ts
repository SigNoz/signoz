import { driver, kit, type Layer } from '../kit';

import { auditLogsDriver, type AuditLogs } from './explorer';
import { withAuditSeed } from './seed';

export const withAuditLogs: Layer<{ audit: AuditLogs }> = (base) =>
	driver('audit', ({ page }) => auditLogsDriver(page))(base);

/** The audit logs `test`: the explorer and its drawer over one worker-scoped seed (`auditSeed`). */
export const test = withAuditLogs(withAuditSeed(kit));

export { expect, SEEDED_DATA_TIMEOUT } from '../kit';
export { encodedTwice, rawExpressionParam } from '../querysearch';
export {
	AUDIT_LOGS_PATH,
	auditLogsDriver,
	type AuditDrawer,
	type AuditLogs,
} from './explorer';
export {
	EVENT_COUNT,
	eventBody,
	isFailure,
	PAGE_SIZE,
	principalFilter,
	type AuditSeed,
} from './seed';
