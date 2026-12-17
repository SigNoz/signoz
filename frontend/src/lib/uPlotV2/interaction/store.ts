import { createStore, type StoreApi } from 'zustand';

import type { FocusSource, HitResolver, InteractionState } from './types';

export interface InteractionActions {
	/** Freezes the current hit and cursor. False when there is nothing to pin. */
	pin: () => boolean;
	unpin: () => void;
	focusSeries: (seriesIndex: number | null, by: FocusSource) => void;
	/** Kept in descending priority. Returns the remover. */
	addResolver: (resolver: HitResolver) => () => void;
}

export type InteractionStore = StoreApi<InteractionState & InteractionActions>;

export function createInteractionStore(): InteractionStore {
	return createStore<InteractionState & InteractionActions>((set, get) => ({
		plot: null,
		cursor: null,
		hit: null,
		pinned: null,
		focus: { seriesIndex: null, by: 'cursor' },
		sync: null,
		resolvers: [],

		pin: (): boolean => {
			const { hit, cursor, pinned } = get();
			if (pinned) {
				return true;
			}
			if (hit == null || cursor == null) {
				return false;
			}
			set({ pinned: { hit, cursor } });
			return true;
		},
		unpin: (): void => {
			if (get().pinned) {
				set({ pinned: null });
			}
		},
		focusSeries: (seriesIndex, by): void => {
			const { focus } = get();
			if (focus.seriesIndex !== seriesIndex || focus.by !== by) {
				set({ focus: { seriesIndex, by } });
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
