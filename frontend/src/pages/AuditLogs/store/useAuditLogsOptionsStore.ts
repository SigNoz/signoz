import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { LOCALSTORAGE } from 'constants/localStorage';

interface AuditLogsOptionsState {
	showQuickFilters: boolean;
	setShowQuickFilters: (newState: boolean) => void;
}

export const useAuditLogsOptionsStore = create<AuditLogsOptionsState>()(
	persist(
		(set) => ({
			showQuickFilters: true,
			setShowQuickFilters: (showQuickFilters: boolean): void => {
				set({ showQuickFilters });
			},
		}),
		{ name: LOCALSTORAGE.AUDIT_LOGS_OPTIONS },
	),
);
