import type uPlot from 'uplot';

import type { InteractionStore } from './store';
import {
	type CursorSnapshot,
	HitPriority,
	type HitResolver,
	type SyncMeta,
} from './types';

export interface Registration {
	store: InteractionStore;
	getSyncMeta: () => SyncMeta | undefined;
}

/** How a receiver reads the source chart's state: uPlot hands it the source
 *  plot, and this maps the plot to its store. */
const registrations = new WeakMap<uPlot, Registration>();

export function register(u: uPlot, registration: Registration): void {
	registrations.set(u, registration);
}

export function unregister(u: uPlot): void {
	registrations.delete(u);
}

export function getRegistration(u: uPlot): Registration | undefined {
	return registrations.get(u);
}

export function getInteractionStore(u: uPlot): InteractionStore | undefined {
	return registrations.get(u)?.store;
}

/** The last answer per plot: uPlot asks the focus distance once per series. */
const overlayAnswers = new WeakMap<
	uPlot,
	{ left: number; top: number; resolvers: HitResolver[]; answer: boolean }
>();

/**
 * Whether an overlay answers for the live cursor. uPlot's series focus and a
 * chart's own cursor hook ask it, so hovering a mark highlights no series.
 */
export function isOverlayUnderCursor(u: uPlot): boolean {
	const store = registrations.get(u)?.store;
	const { left = -10, top = -10, idx = null } = u.cursor;
	if (!store || left < 0 || top < 0) {
		return false;
	}
	const state = store.getState();
	const { resolvers } = state;
	// Sorted by descending priority, so no overlay means nothing to ask.
	if ((resolvers[0]?.priority ?? -1) < HitPriority.Overlay) {
		return false;
	}
	const last = overlayAnswers.get(u);
	if (
		last &&
		last.left === left &&
		last.top === top &&
		last.resolvers === resolvers
	) {
		return last.answer;
	}
	const cursor: CursorSnapshot = {
		left,
		top,
		idx,
		idxs: u.cursor.idxs ?? [],
		viaSync: false,
	};
	const answer = resolvers.some(
		(resolver) =>
			resolver.priority >= HitPriority.Overlay &&
			resolver.resolve(u, cursor, state) !== null,
	);
	overlayAnswers.set(u, { left, top, resolvers, answer });
	return answer;
}
