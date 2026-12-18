import type uPlot from 'uplot';

import type { ExtendedSeries } from '../config/types';
import { seriesHitResolver } from './seriesResolver';
import type { InteractionStore } from './store';
import { getCommonGroupByKeys, matchSyncedSeries } from './sync';
import {
	type CursorSnapshot,
	DashboardCursorSync,
	type Hit,
	HitPriority,
	type HitResolver,
	type InteractionPluginOptions,
	type InteractionSyncOptions,
	type SyncMeta,
} from './types';

declare module 'uplot' {
	interface Cursor {
		/** uPlot's own lock flag, toggled by its `cursor.lock` option; untyped upstream. */
		_lock?: boolean;
	}
}

interface Registration {
	store: InteractionStore;
	getSyncMeta: () => SyncMeta | undefined;
}

/** How a receiver reads the source chart's state: uPlot hands it the source
 *  plot, and this maps the plot to its store. */
const registrations = new WeakMap<uPlot, Registration>();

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

function sameIdxs(
	a: ReadonlyArray<number | null>,
	b: ReadonlyArray<number | null>,
): boolean {
	return a.length === b.length && a.every((idx, i) => idx === b[i]);
}

/** Keeps the previous `idxs` array when nothing in it moved, so a pixel move
 *  that stays on the same points is a cheap change for subscribers. */
function snapshotCursor(
	u: uPlot,
	viaSync: boolean,
	previous: CursorSnapshot | null,
): CursorSnapshot {
	const { left = -10, top = -10, idx = null } = u.cursor;
	const raw = u.cursor.idxs ?? [];
	const idxs =
		previous && sameIdxs(previous.idxs, raw) ? previous.idxs : [...raw];
	return { left, top, idx, idxs, viaSync };
}

function sameIndexes(
	a: readonly number[] | null,
	b: readonly number[] | null,
): boolean {
	return a === b || (a != null && b != null && sameIdxs(a, b));
}

function sameSnapshot(a: CursorSnapshot | null, b: CursorSnapshot): boolean {
	return (
		a != null &&
		a.left === b.left &&
		a.top === b.top &&
		a.idx === b.idx &&
		a.viaSync === b.viaSync &&
		a.idxs === b.idxs
	);
}

function resolveHit(
	u: uPlot,
	cursor: CursorSnapshot,
	store: InteractionStore,
): Hit | null {
	const state = store.getState();
	for (const resolver of state.resolvers) {
		const hit = resolver.resolve(u, cursor, state);
		if (hit) {
			return hit;
		}
	}
	return null;
}

function focusedLabels(u: uPlot): Record<string, string> | null {
	const index = getInteractionStore(u)?.getState().focus.seriesIndex;
	return index == null
		? null
		: ((u.series[index] as ExtendedSeries).metric ?? null);
}

export interface InteractionHooks {
	init: (u: uPlot) => void;
	setSeries: (u: uPlot, seriesIndex: number | null, opts: uPlot.Series) => void;
	setCursor: (u: uPlot) => void;
	setLegend: (u: uPlot) => void;
	setData: (u: uPlot) => void;
	destroy: (u: uPlot) => void;
}

export interface InteractionPlugin {
	/** Added through the builder's live hooks object, so they reach a plot that
	 *  already exists; uPlot copies a plugin's hooks only at construction. */
	hooks: InteractionHooks;
	/** The cursor sync to set on the builder; absent when sync is off. */
	cursorSync?: uPlot.Cursor.Sync;
	/** uPlot's series focus distance to set on the builder: infinite while an
	 *  overlay is under the cursor, so no series focuses behind a mark. */
	focusDistance: NonNullable<uPlot.Cursor.Focus['dist']>;
	/** Drops the series resolver and the store subscription. The plot's own
	 *  destroy does not: a plot is destroyed and recreated when its data empties
	 *  and refills. */
	dispose: () => void;
}

/**
 * The one set of uPlot hooks that knows what is under the cursor. It snapshots
 * the cursor, asks the resolvers, tracks focus and pin, and on a synced cursor
 * matches this chart's series against the source's. Everything else reads the store.
 */
export function createInteractionPlugin(
	store: InteractionStore,
	{ sync }: InteractionPluginOptions = {},
): InteractionPlugin {
	// Weak, so a receiver does not keep a destroyed source plot alive.
	let sourceRef: WeakRef<uPlot> | null = null;
	let applyingSyncFocus = false;
	let yCrosshair: HTMLElement | null = null;
	let lastSourceGroupBy: SyncMeta['groupByPerQuery'];
	let commonKeys: string[] = [];
	const removeSeriesResolver = store.getState().addResolver(seriesHitResolver);

	/** Always re-asks the resolvers: a chart's own cursor hook, or a refetch under
	 *  a still cursor, changes the answer without moving the cursor. */
	const refresh = (u: uPlot, viaSync: boolean): void => {
		if (store.getState().pinned) {
			return;
		}
		const previous = store.getState();
		const cursor = snapshotCursor(u, viaSync, previous.cursor);
		const next = resolveHit(u, cursor, store);
		const hit = next && previous.hit?.key === next.key ? previous.hit : next;
		if (hit === previous.hit && sameSnapshot(previous.cursor, cursor)) {
			return;
		}
		store.setState({ cursor, hit });
	};

	// A resolver that arrives after the cursor is already on the plot answers at once.
	const unsubscribeResolvers = store.subscribe((state, previous) => {
		if (state.resolvers !== previous.resolvers && state.plot) {
			refresh(state.plot, state.cursor?.viaSync ?? false);
		}
	});

	const focusForSync = (u: uPlot, index: number | null): void => {
		applyingSyncFocus = true;
		u.setSeries(index, { focus: true });
		applyingSyncFocus = false;
	};

	const applySync = (u: uPlot, options: InteractionSyncOptions): void => {
		yCrosshair ??= u.root.querySelector<HTMLElement>('.u-cursor-y');
		const source = sourceRef?.deref();
		const sourceRegistration = source ? registrations.get(source) : undefined;
		if (!source || !sourceRegistration || (u.cursor.left ?? -1) < 0) {
			store.setState({ sync: null });
			focusForSync(u, null);
			return;
		}
		const sourceMeta = sourceRegistration.getSyncMeta();
		const receiverMeta = options.getMeta();
		if (sourceMeta?.groupByPerQuery !== lastSourceGroupBy) {
			lastSourceGroupBy = sourceMeta?.groupByPerQuery;
			commonKeys = getCommonGroupByKeys(
				sourceMeta?.groupByPerQuery,
				receiverMeta?.groupByPerQuery,
			);
		}
		const match = matchSyncedSeries({
			sourceMeta,
			sourceLabels: focusedLabels(source),
			receiverMeta,
			receiverSeries: u.series,
			commonKeys,
		});
		if (yCrosshair) {
			yCrosshair.style.display = match.showYCrosshair ? '' : 'none';
		}
		const previous = store.getState().sync;
		if (
			previous?.show !== match.show ||
			!sameIndexes(previous.matchedSeries, match.matchedSeries)
		) {
			store.setState({
				sync: { show: match.show, matchedSeries: match.matchedSeries },
			});
		}
		focusForSync(u, match.focusIndex);
	};

	return {
		hooks: {
			init: (u): void => {
				registrations.set(u, {
					store,
					getSyncMeta: sync?.getMeta ?? ((): undefined => undefined),
				});
				store.setState({ plot: u });
			},
			setSeries: (u, index, opts): void => {
				if (!('focus' in opts) || store.getState().pinned) {
					return;
				}
				let by: 'cursor' | 'sync' | 'legend' = 'legend';
				if (applyingSyncFocus) {
					by = 'sync';
				} else if (u.cursor.event != null) {
					by = 'cursor';
				}
				store.getState().focusSeries(index ?? null, by);
				refresh(u, u.cursor.event == null && sourceRef != null);
			},
			setCursor: (u): void => {
				const viaSync = u.cursor.event == null;
				if (store.getState().pinned) {
					return;
				}
				if (viaSync && sync) {
					applySync(u, sync);
				} else if (viaSync) {
					sourceRef = null;
				}
				if (!viaSync && yCrosshair) {
					yCrosshair.style.display = '';
				}
				refresh(u, viaSync && sourceRef != null);
			},
			setLegend: (u): void => {
				refresh(u, u.cursor.event == null && sourceRef != null);
			},
			setData: (): void => {
				store.getState().unpin();
			},
			destroy: (u): void => {
				registrations.delete(u);
				store.setState({
					plot: null,
					cursor: null,
					hit: null,
					pinned: null,
					sync: null,
				});
			},
		},
		dispose: (): void => {
			unsubscribeResolvers();
			removeSeriesResolver();
		},
		focusDistance: (u, _seriesIdx, _dataIdx, valPos, curPos): number =>
			isOverlayUnderCursor(u) ? Infinity : Math.abs(valPos - curPos),
		cursorSync:
			sync && sync.mode !== DashboardCursorSync.None
				? {
						key: sync.key,
						scales:
							sync.mode === DashboardCursorSync.Crosshair ? ['x', 'y'] : ['x', null],
						filters: {
							// uPlot hands over the source plot before applying its cursor.
							sub: (_type, src): boolean => {
								sourceRef = new WeakRef(src);
								return true;
							},
						},
					}
				: undefined,
	};
}
