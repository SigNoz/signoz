import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { LOCALSTORAGE } from 'constants/localStorage';
import { FontSize, LogViewMode } from 'container/OptionsMenu/types';

interface AuditLogsOptionsState {
	fontSize: FontSize;
	setFontSize: (fontSize: FontSize) => void;
	format: LogViewMode;
	setFormat: (format: LogViewMode) => void;
	showQuickFilters: boolean;
	setShowQuickFilters: (newState: boolean) => void;
	maxLines: number;
	setMaxLines: (maxLines: number) => void;
}

export const useAuditLogsOptionsStore = create<AuditLogsOptionsState>()(
	persist(
		(set) => ({
			fontSize: FontSize.SMALL,
			setFontSize: (fontSize): void => {
				set({ fontSize });
			},
			format: 'table',
			setFormat: (format): void => {
				set({ format });
			},
			showQuickFilters: true,
			setShowQuickFilters: (showQuickFilters: boolean): void => {
				set({ showQuickFilters });
			},
			maxLines: 1,
			setMaxLines: (maxLines): void => {
				set({ maxLines });
			},
		}),
		{ name: LOCALSTORAGE.AUDIT_LOGS_OPTIONS },
	),
);
