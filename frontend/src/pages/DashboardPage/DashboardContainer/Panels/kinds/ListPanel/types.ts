import type { HTMLAttributes } from 'react';
import type {
	Querybuildertypesv5RawRowDTO,
	TelemetrytypesSignalDTO,
	TelemetrytypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { VIEWS } from 'components/LogDetail/constants';
import type { AuditLog } from 'pages/AuditLogs/types';
import type { RawTableRow } from 'pages/DashboardPage/DashboardContainer/queryV5/prepareRawTable';
import type { ILog } from 'types/api/logs/log';

export interface ListDefaultLogDetail {
	kind: 'log';
	activeLog: ILog | null;
	selectedTab: VIEWS;
	logs: ILog[];
	onClose: () => void;
	onNavigateLog: (log: ILog) => void;
}

export interface ListAuditLogDetail {
	kind: 'audit';
	activeLog: AuditLog | null;
	logs: AuditLog[];
	handleCloseLogDetail: () => void;
	handleSetActiveLog: (log: AuditLog) => void;
}

export type ListLogDetail = ListDefaultLogDetail | ListAuditLogDetail;

export interface UseListRowInteractionArgs {
	/** Telemetry signal of the panel's first builder query (logs vs traces). */
	signal: TelemetrytypesSignalDTO;
	/** Source within the signal; audit logs get their own drawer. */
	source: TelemetrytypesSourceDTO | undefined;
	records: {
		/** Current page rows, mapped for log-detail navigation. */
		rows: RawTableRow[];
		/** Unflattened response rows, indexed by `RawTableRow.key`. */
		sourceRows: Querybuildertypesv5RawRowDTO[];
	};
}

export interface UseListRowInteractionReturn {
	/** antd `onRow` handler: opens the log drawer or navigates to a trace. */
	onRow: (
		row: RawTableRow,
	) => HTMLAttributes<HTMLElement> & { 'data-testid': string };
	/** Log-drawer state — `null` for non-log panels (renderer skips the drawer). */
	logDetail: ListLogDetail | null;
}
