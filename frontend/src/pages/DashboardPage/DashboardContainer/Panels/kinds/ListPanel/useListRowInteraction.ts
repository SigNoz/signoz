import { type MouseEvent, useCallback, useMemo } from 'react';
import {
	TelemetrytypesSignalDTO,
	TelemetrytypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import { VIEW_TYPES } from 'components/LogDetail/constants';
import { getTraceLink } from 'container/TracesExplorer/ListView/utils';
import useLogDetailHandlers from 'hooks/logs/useLogDetailHandlers';
import { navigate } from 'lib/router/navigation';
import { useAuditLogDetail } from 'pages/AuditLogs/hooks/useAuditLogDetail';
import type { RowData } from 'lib/query/createTableColumnsFromQuery';
import { openInNewTab } from 'utils/navigation';

import type { RawTableRow } from 'pages/DashboardPage/DashboardContainer/queryV5/prepareRawTable';

import { rawRowToAuditLog } from './rawRowToAuditLog';
import { rawRowToILog } from './rawRowToILog';
import type {
	ListLogDetail,
	UseListRowInteractionArgs,
	UseListRowInteractionReturn,
} from './types';

/**
 * Signal-aware row interaction for the List panel, reusing the shared surfaces:
 * a `logs` panel opens the `LogDetail` drawer (with prev/next navigation and
 * add-to-query), or the audit drawer for audit logs; a `traces` panel navigates
 * to the trace detail page (⌘/Ctrl-click → new tab). Mirrors V1's Logs/Traces
 * list components.
 */
export function useListRowInteraction({
	signal,
	source,
	records: { rows, sourceRows },
}: UseListRowInteractionArgs): UseListRowInteractionReturn {
	const isAuditLogs =
		signal === TelemetrytypesSignalDTO.logs &&
		source === TelemetrytypesSourceDTO.audit;
	const isLogs = signal === TelemetrytypesSignalDTO.logs && !isAuditLogs;
	const isTraces = signal === TelemetrytypesSignalDTO.traces;

	const { activeLog, selectedTab, handleSetActiveLog, handleCloseLogDetail } =
		useLogDetailHandlers();
	const {
		activeLog: activeAuditLog,
		handleSetActiveLog: handleSetActiveAuditLog,
		handleCloseLogDetail: handleCloseAuditLogDetail,
	} = useAuditLogDetail();

	const logs = useMemo(
		() => (isLogs ? rows.map(rawRowToILog) : []),
		[isLogs, rows],
	);

	const auditLogs = useMemo(
		() =>
			isAuditLogs ? rows.map((row) => rawRowToAuditLog(sourceRows[row.key])) : [],
		[isAuditLogs, rows, sourceRows],
	);

	const onRow = useCallback(
		(row: RawTableRow): ReturnType<UseListRowInteractionReturn['onRow']> => ({
			'data-testid': `list-panel-row-${row.key}`,
			onClick: (event: MouseEvent): void => {
				if (isTraces) {
					const link = getTraceLink(row as unknown as RowData);
					if (event.metaKey || event.ctrlKey) {
						openInNewTab(link);
					} else {
						navigate(link);
					}
					return;
				}
				if (isAuditLogs) {
					handleSetActiveAuditLog(rawRowToAuditLog(sourceRows[row.key]));
					return;
				}
				if (isLogs) {
					handleSetActiveLog(rawRowToILog(row));
				}
			},
		}),
		[
			isAuditLogs,
			isLogs,
			isTraces,
			sourceRows,
			handleSetActiveAuditLog,
			handleSetActiveLog,
		],
	);

	const logDetail = useMemo<ListLogDetail | null>(() => {
		if (isAuditLogs) {
			return {
				kind: 'audit',
				activeLog: activeAuditLog,
				logs: auditLogs,
				handleCloseLogDetail: handleCloseAuditLogDetail,
				handleSetActiveLog: handleSetActiveAuditLog,
			};
		}
		if (isLogs) {
			return {
				kind: 'log',
				activeLog,
				selectedTab: selectedTab ?? VIEW_TYPES.OVERVIEW,
				logs,
				onClose: handleCloseLogDetail,
				onNavigateLog: handleSetActiveLog,
			};
		}
		return null;
	}, [
		isAuditLogs,
		activeAuditLog,
		auditLogs,
		handleCloseAuditLogDetail,
		handleSetActiveAuditLog,
		isLogs,
		activeLog,
		selectedTab,
		logs,
		handleCloseLogDetail,
		handleSetActiveLog,
	]);

	return { onRow, logDetail };
}
