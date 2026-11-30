import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { LOCALSTORAGE } from 'constants/localStorage';
import { FontSize, LogViewMode } from 'container/OptionsMenu/types';

interface AuditLogsOptionsState {
	fontSize: FontSize;
	setFontSize: (fontSize: FontSize) => void;
	format: Extract<LogViewMode, 'raw' | 'table'>;
	setFormat: (format: Extract<LogViewMode, 'raw' | 'table'>) => void;
	quickFilterCollapsed: boolean;
	setQuickFilterCollapsed: (newState: boolean) => void;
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
			quickFilterCollapsed: false,
			setQuickFilterCollapsed: (quickFilterCollapsed: boolean): void => {
				set({ quickFilterCollapsed });
			},
			maxLines: 1,
			setMaxLines: (maxLines): void => {
				set({ maxLines });
			},
		}),
		{ name: LOCALSTORAGE.AUDIT_LOGS_OPTIONS },
	),
);
