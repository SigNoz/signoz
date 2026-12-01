import { useCallback } from 'react';
import { useActiveLog } from 'hooks/logs/useActiveLog';
import { UseActiveLog } from 'hooks/logs/types';
import { useIsTextSelected } from 'hooks/useIsTextSelected';

import { AuditLog } from '../AuditLogs.types';

interface UseAuditLogDetailReturn {
	activeLog: AuditLog | null;
	handleSetActiveLog: (log: AuditLog) => void;
	handleCloseLogDetail: () => void;
	onAddToQuery: UseActiveLog['onAddToQuery'];
}

export function useAuditLogDetail(): UseAuditLogDetailReturn {
	const { activeLog, onSetActiveLog, onClearActiveLog, onAddToQuery } =
		useActiveLog<AuditLog>();
	const isTextSelected = useIsTextSelected();

	const handleSetActiveLog = useCallback(
		(log: AuditLog): void => {
			if (isTextSelected()) {
				return;
			}
			if (activeLog?.id === log.id) {
				onClearActiveLog();
				return;
			}
			onSetActiveLog(log);
		},
		[activeLog, isTextSelected, onClearActiveLog, onSetActiveLog],
	);

	return {
		activeLog,
		handleSetActiveLog,
		handleCloseLogDetail: onClearActiveLog,
		onAddToQuery,
	};
}
