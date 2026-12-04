import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { LOCALSTORAGE } from 'constants/localStorage';
import { FontSize, LogViewMode } from 'container/OptionsMenu/types';

interface AuditLogsOptionsState {
	fontSize: FontSize;
	format: LogViewMode;
	showQuickFilters: boolean;
	maxLines: number;
	setFontSize: (fontSize: FontSize) => void;
	setFormat: (format: LogViewMode) => void;
	setShowQuickFilters: (newState: boolean) => void;
	setMaxLines: (maxLines: number) => void;
}

export const useAuditLogsOptionsStore = create<AuditLogsOptionsState>()(
	persist(
		(set) => ({
			fontSize: FontSize.SMALL,
			format: 'table',
			showQuickFilters: true,
			maxLines: 1,
			setFontSize: (fontSize): void => {
				set({ fontSize });
			},
			setFormat: (format): void => {
				set({ format });
			},
			setShowQuickFilters: (showQuickFilters: boolean): void => {
				set({ showQuickFilters });
			},
			setMaxLines: (maxLines): void => {
				set({ maxLines });
			},
		}),
		{ name: LOCALSTORAGE.AUDIT_LOGS_OPTIONS },
	),
);
