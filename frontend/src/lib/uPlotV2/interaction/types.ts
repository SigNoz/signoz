import type uPlot from 'uplot';

export enum DashboardCursorSync {
	Crosshair = 'crosshair',
	None = 'none',
	Tooltip = 'tooltip',
}

/** Whether a synced tooltip hides the receiver series that don't match the
 *  source's focused series, or lists every series and highlights the matches. */
export enum SyncTooltipFilterMode {
	Filtered = 'filtered',
	All = 'all',
}

/** Kinds every chart can emit; a chart's own kinds are enums next to it. */
export enum HitKind {
	Series = 'series',
}

/** Resolvers are asked in descending priority; the first answer wins. */
export enum HitPriority {
	Overlay = 100,
	Chart = 50,
	Series = 0,
}

/** What is under the cursor, as the chart or an overlay describes it. */
export interface Hit<K extends string = string, T = unknown> {
	kind: K;
	/** Identity: the tooltip re-renders when it changes. */
	key: string;
	/** Plot-relative CSS px to place the tooltip at; defaults to the cursor. */
	anchor?: { left: number; top: number };
	data: T;
}

/** The focused series. `seriesIndex` is null on a synced cursor that shows
 *  every series with none focused. */
export type SeriesHit = Hit<HitKind.Series, { seriesIndex: number | null }>;

export interface CursorSnapshot {
	/** Plot-relative CSS px; negative when the cursor is off the plot. */
	left: number;
	top: number;
	idx: number | null;
	/** Per series, the data index under the cursor. */
	idxs: Array<number | null>;
	/** Driven by another chart in the sync group, not by this plot's pointer. */
	viaSync: boolean;
}

export type FocusSource = 'cursor' | 'sync' | 'legend' | 'tooltip' | 'overlay';

export interface FocusState {
	seriesIndex: number | null;
	by: FocusSource;
}

/** Receiver-side result of a synced cursor. `matchedSeries` null means no
 *  filtering applies; an empty list means nothing matched. */
export interface SyncState {
	show: boolean;
	matchedSeries: number[] | null;
}

export interface InteractionState {
	plot: uPlot | null;
	cursor: CursorSnapshot | null;
	hit: Hit | null;
	/** Frozen cursor and hit while pinned; the live ones keep updating underneath. */
	pinned: { hit: Hit; cursor: CursorSnapshot } | null;
	focus: FocusState;
	sync: SyncState | null;
	resolvers: HitResolver[];
}

export interface HitResolver {
	priority: HitPriority;
	resolve: (
		u: uPlot,
		cursor: CursorSnapshot,
		state: InteractionState,
	) => Hit | null;
}

export interface SyncMeta {
	yAxisUnit?: string;
	groupByPerQuery?: Record<string, Array<{ key: string }>>;
	filterMode?: SyncTooltipFilterMode;
}

export interface InteractionSyncOptions {
	key: string;
	mode: DashboardCursorSync;
	/** Read on every synced cursor move, so a mode change needs no rebuild. */
	getMeta: () => SyncMeta | undefined;
}

export interface InteractionPluginOptions {
	sync?: InteractionSyncOptions;
}
