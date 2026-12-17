import type {
	DashboardtypesPanelDTO,
	DashboardtypesPanelPluginDTO,
	DashboardtypesPanelSpecDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { ReactNode } from 'react';
import type { IRenderTooltipActionsArgs } from 'lib/uPlotV2/components/types';
import type {
	DashboardCursorSync,
	SyncTooltipFilterMode,
} from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import { PanelMode } from 'lib/visualization/panels/types';
import type {
	PanelPagination,
	PanelQueryData,
} from 'pages/DashboardPage/DashboardContainer/queryV5/types';

import type { DrilldownContext } from './drilldown';
import type { PanelInteractionMap } from './interactions';
import type { PanelKind } from './panelKind';

/** What the docked tooltip is about, resolved by the renderer that drew it. */
export interface TooltipActionsRenderArgs extends IRenderTooltipActionsArgs {
	context: DrilldownContext | null;
}

export interface TooltipDrilldownRendererProps {
	renderActions: (args: TooltipActionsRenderArgs) => ReactNode;
}

/** Dashboard-wide rendering preferences propagated to every panel renderer. */
export interface DashboardPreference {
	/** Cursor-sync mode; always present — `DashboardCursorSync.None` is the off state. */
	syncMode: DashboardCursorSync;
	/** Filter applied to the synced tooltip across panels. */
	syncFilterMode?: SyncTooltipFilterMode;
	/** Dashboard id, for renderers that scope per-dashboard state. */
	dashboardId?: string;
}

/** Kind-agnostic props every renderer receives; kind-specific interactions are layered on by PanelRendererProps<K>. */
export interface BaseRendererProps {
	panelId: string;
	/** The whole panel — renderers derive `spec` and `queries` from it. Required: the render boundary only mounts once panel + kind resolve. */
	panel: DashboardtypesPanelDTO;
	/** Raw V5 fetch result — response + the request that produced it. */
	data: PanelQueryData;
	isFetching: boolean;
	/** Showing a prior page's data while the next loads; list renderers swap in skeleton rows. */
	isPreviousData?: boolean;
	error: Error | null;
	/** Re-run the panel query; wired to the no-data Retry affordance. Optional so standalone call sites (e.g. the editor preview) can omit it. */
	refetch?: () => void;
	/** Gate for the drill-down right-click menu. Off by default in V2. */
	enableDrillDown?: boolean;
	/** Drilldown inside the docked tooltip; a chart renderer adds the series' context. */
	tooltipDrilldown?: TooltipDrilldownRendererProps;
	/** Render context (dashboard widget vs. standalone vs. editor); see PanelMode. */
	panelMode: PanelMode;
	/** Dashboard-level preferences propagated to every panel; shell resolves, renderer consumes. */
	dashboardPreference?: DashboardPreference;
	/** Free-text header filter, applied client-side. Only meaningful for kinds that declare `actions.search`. */
	searchTerm?: string;
	/** Server-side paging handles. Present only for raw/list panels; others ignore it. */
	pagination?: PanelPagination;
}

// The single plugin variant for kind K, picked from the generated plugin union.
// Distributes over the union, coercing each member's nominal kind-enum to its
// string value (`${VK & string}`) to match K. K = PanelKind recovers the full union.
type PluginOfKind<K extends PanelKind> =
	DashboardtypesPanelPluginDTO extends infer V
		? V extends { kind: infer VK }
			? `${VK & string}` extends K
				? V
				: never
			: never
		: never;

// The panel narrowed to kind K: the wire DTO with `plugin` (and `plugin.spec`)
// fixed to K's single variant, so a renderer reads `panel.spec.plugin.spec` as
// its own spec type with no cast.
export type PanelOfKind<K extends PanelKind = PanelKind> = Omit<
	DashboardtypesPanelDTO,
	'spec'
> & {
	spec: Omit<DashboardtypesPanelSpecDTO, 'plugin'> & {
		plugin: PluginOfKind<K>;
	};
};

/**
 * Props a static (query-less) renderer receives: its panel and render context,
 * nothing of the fetch lifecycle. `dashboardId` scopes store reads (resolved
 * variables); the editor route seeds the same store, so previews of an unsaved
 * panel resolve variables the way the grid does.
 */
export interface StaticRendererProps<K extends PanelKind = PanelKind> {
	panelId: string;
	panel: PanelOfKind<K>;
	panelMode: PanelMode;
	dashboardId?: string;
	/**
	 * Writes the authored body back. Supplied only by a host with somewhere to put
	 * it — the grid patches, the editor updates its draft — so its absence is what
	 * makes a surface read-only.
	 */
	onChangeText?: (text: string) => void;
}

// Renderer props for kind K: the base (with `panel` narrowed to K) plus K's
// interaction surface (PanelInteractionMap[K]), so a renderer sees its exact spec
// and only the gestures it supports. The default K = PanelKind is the widest surface.
export type PanelRendererProps<K extends PanelKind = PanelKind> = Omit<
	BaseRendererProps,
	'panel'
> & {
	panel: PanelOfKind<K>;
} & PanelInteractionMap[K];
