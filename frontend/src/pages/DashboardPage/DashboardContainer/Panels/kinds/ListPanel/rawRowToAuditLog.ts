import { convertRawRowData } from 'api/v5/queryRange/convertV5Response';
import type { Querybuildertypesv5RawRowDTO } from 'api/generated/services/sigNoz.schemas';
import type { AuditLog } from 'pages/AuditLogs/types';

/** Shapes a raw audit row the way the Audit Logs page receives it. */
export function rawRowToAuditLog({
	data,
	timestamp,
}: Querybuildertypesv5RawRowDTO): AuditLog {
	// Raw rows are untyped; the Audit Logs page casts them too.
	return convertRawRowData(data ?? {}, timestamp) as AuditLog;
}
