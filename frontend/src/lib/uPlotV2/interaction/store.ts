import { createStore } from 'zustand';

import type {
	InteractionActions,
	InteractionState,
	InteractionStore,
} from './types';

export function createInteractionStore(): InteractionStore {
	return createStore<InteractionState & InteractionActions>((set, get) => ({
		plot: null,
		cursor: null,
		hit: null,
		pinned: null,
		focus: { seriesIndex: null },
		sync: null,
		resolvers: [],

		pin: (): boolean => {
			const { hit, cursor, pinned, focus } = get();
			if (pinned) {
				return true;
			}
			if (hit == null || cursor == null) {
				return false;
			}
			set({ pinned: { hit, cursor, seriesIndex: focus.seriesIndex } });
			return true;
		},
		unpin: (): void => {
			if (get().pinned) {
				set({ pinned: null });
			}
		},
		focusSeries: (seriesIndex): void => {
			if (get().focus.seriesIndex !== seriesIndex) {
				set({ focus: { seriesIndex } });
			}
		},
		addResolver: (resolver): (() => void) => {
			set((state) => ({
				resolvers: [...state.resolvers, resolver].sort(
					(a, b) => b.priority - a.priority,
				),
			}));
			return (): void => {
				set((state) => ({
					resolvers: state.resolvers.filter((r) => r !== resolver),
				}));
			};
		},
	}));
}
