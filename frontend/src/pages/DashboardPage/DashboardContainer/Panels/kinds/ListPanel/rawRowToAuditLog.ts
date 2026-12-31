import { defaults } from 'lodash-es';
import { convertRawRowData } from 'api/v5/queryRange/convertV5Response';
import type { Querybuildertypesv5RawRowDTO } from 'api/generated/services/sigNoz.schemas';
import type { AuditLog } from 'pages/AuditLogs/types';

/** Shapes a raw audit row the way the Audit Logs page receives it. */
export function rawRowToAuditLog({
	data,
	timestamp,
}: Querybuildertypesv5RawRowDTO): AuditLog {
	// A query's `selectFields` drops the maps the drawer reads.
	// Raw rows are untyped; the Audit Logs page casts them too.
	return convertRawRowData(
		defaults({ ...data }, { attributes: {}, resource: {} }),
		timestamp,
	) as AuditLog;
}
