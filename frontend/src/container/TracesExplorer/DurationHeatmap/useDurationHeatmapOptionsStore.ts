import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { LOCALSTORAGE } from 'constants/localStorage';

interface DurationHeatmapOptionsState {
	showDurationHeatmap: boolean;
	setShowDurationHeatmap: (showDurationHeatmap: boolean) => void;
}

export const useDurationHeatmapOptionsStore =
	create<DurationHeatmapOptionsState>()(
		persist(
			(set) => ({
				showDurationHeatmap: false,
				setShowDurationHeatmap: (showDurationHeatmap): void => {
					set({ showDurationHeatmap });
				},
			}),
			{ name: LOCALSTORAGE.SHOW_TRACES_DURATION_HEATMAP },
		),
	);
