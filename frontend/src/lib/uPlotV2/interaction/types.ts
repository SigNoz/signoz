import type uPlot from 'uplot';
import type { StoreApi } from 'zustand';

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

export interface FocusState {
	seriesIndex: number | null;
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
	/** Frozen hit, cursor and focused series while pinned; the live ones keep
	 *  updating underneath. */
	pinned: {
		hit: Hit;
		cursor: CursorSnapshot;
		seriesIndex: number | null;
	} | null;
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

export interface InteractionActions {
	/** Freezes the current hit, cursor and focus. False when there is nothing to pin. */
	pin: () => boolean;
	unpin: () => void;
	focusSeries: (seriesIndex: number | null) => void;
	/** Kept in descending priority. Returns the remover. */
	addResolver: (resolver: HitResolver) => () => void;
}

export type InteractionStore = StoreApi<InteractionState & InteractionActions>;

export interface Registration {
	store: InteractionStore;
	getSyncMeta: () => SyncMeta | undefined;
}

export interface SyncMatchArgs {
	sourceMeta: SyncMeta | undefined;
	/** The source's focused series labels; null when nothing is focused there. */
	sourceLabels: Record<string, string> | null;
	receiverMeta: SyncMeta | undefined;
	receiverSeries: uPlot.Series[];
	commonKeys: string[];
}

export interface SyncMatch extends SyncState {
	/** The receiver series to focus, for the dimming; null for none. */
	focusIndex: number | null;
	/** Only a comparable unit earns the horizontal crosshair. */
	showYCrosshair: boolean;
}

export interface InteractionHooks {
	init: (u: uPlot) => void;
	setSeries: (
		u: uPlot,
		seriesIndex: number | null,
		opts: Parameters<uPlot['setSeries']>[1],
	) => void;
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
