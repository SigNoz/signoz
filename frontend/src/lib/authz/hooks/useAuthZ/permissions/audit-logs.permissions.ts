import { buildPermission } from '../utils';

export const AuditLogsReadPermission = buildPermission('read', 'audit-logs:*');
