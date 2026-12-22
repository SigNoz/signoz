import { isEqual } from 'lodash-es';
import type { QueryKey } from 'react-query';
import type { StateCreator } from 'zustand';
import type {
	DashboardtypesGettableDashboardV2DTO,
	Querybuildertypesv5QueryRangeRequestDTO,
	QueryRangeV5200,
} from 'api/generated/services/sigNoz.schemas';

import { resolveControls } from '../../controls/dashboardControls';
import type {
	DashboardControls,
	DashboardControlsInput,
} from '../../controls/types';
import type { DrilldownActionsInput } from '../../Panels/interactions/providers';
import type { PanelMenuActions } from '../../Panels/interactions/types';
import type { DashboardStore } from '../useDashboardStore';

/**
 * The react-query entry a host loaded the dashboard into, and how to read the
 * dashboard out of it. Must be referentially stable (module-level).
 */
export interface DashboardQuerySource {
	queryKey: QueryKey;
	// `never` accepts any host's response type; the one caller casts at the boundary.
	select: (response: never) => DashboardtypesGettableDashboardV2DTO | undefined;
}

/**
 * Runs a panel's query, when not via `POST /api/v5/query_range`. `key` joins
 * every panel cache key, so results from different runners never mix.
 */
export interface QueryRunner {
	key: string;
	run: (request: {
		panelId: string;
		requestPayload: Querybuildertypesv5QueryRangeRequestDTO;
		signal?: AbortSignal;
	}) => Promise<QueryRangeV5200>;
}

/**
 * The page context the subtree can't derive for itself: which dashboard is open,
 * where its cached copy lives, how to refetch it, and whether the host forces it
 * view-only. Editability is deliberately absent — `useDashboardEditContext`
 * derives it from the caches.
 */
export interface EditContextSlice {
	dashboardId: string;
	/** `null` reads the dashboards API entry for `dashboardId`. */
	querySource: DashboardQuerySource | null;
	refetch: () => void;
	readOnly: boolean;
	/** Resolved: the host's `controls` over the defaults, writing ones off when read-only. */
	controls: DashboardControls;
	/** `null` runs panel queries on `query_range`. */
	queryRunner: QueryRunner | null;
	/** `null` offers the built-in drilldown actions. */
	drilldownActions: DrilldownActionsInput | null;
	/** `null` adds nothing to the panel ⋮ menu. */
	panelMenuActions: PanelMenuActions | null;
	setEditContext: (ctx: {
		dashboardId: string;
		refetch: () => void;
		querySource?: DashboardQuerySource;
		readOnly?: boolean;
		controls?: DashboardControlsInput;
		queryRunner?: QueryRunner;
		drilldownActions?: DrilldownActionsInput;
		panelMenuActions?: PanelMenuActions;
	}) => void;
}

export const createEditContextSlice: StateCreator<
	DashboardStore,
	[['zustand/persist', unknown]],
	[],
	EditContextSlice
> = (set, get) => ({
	dashboardId: '',
	querySource: null,
	refetch: (): void => undefined,
	readOnly: false,
	controls: resolveControls(undefined, false),
	queryRunner: null,
	drilldownActions: null,
	panelMenuActions: null,
	// Idempotent (no-op when unchanged) so it's safe to call during render.
	setEditContext: (ctx): void => {
		const prev = get();
		const querySource = ctx.querySource ?? null;
		const readOnly = ctx.readOnly ?? false;
		// Hosts pass `controls` inline, so compare by value, not reference.
		const controls = resolveControls(ctx.controls, readOnly);
		const queryRunner = ctx.queryRunner ?? null;
		const drilldownActions = ctx.drilldownActions ?? null;
		const panelMenuActions = ctx.panelMenuActions ?? null;
		if (
			prev.dashboardId === ctx.dashboardId &&
			prev.refetch === ctx.refetch &&
			prev.readOnly === readOnly &&
			prev.querySource === querySource &&
			isEqual(prev.controls, controls) &&
			// The key identifies a runner, so an inline one doesn't re-seed on every render.
			prev.queryRunner?.key === queryRunner?.key &&
			prev.drilldownActions === drilldownActions &&
			prev.panelMenuActions === panelMenuActions
		) {
			return;
		}
		set({
			dashboardId: ctx.dashboardId,
			querySource,
			refetch: ctx.refetch,
			readOnly,
			controls,
			queryRunner,
			drilldownActions,
			panelMenuActions,
		});
	},
});
