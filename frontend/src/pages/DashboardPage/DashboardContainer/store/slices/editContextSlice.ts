import { isEqual } from 'lodash-es';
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
import type { DashboardStore } from '../useDashboardStore';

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
	/** The host's dashboard on a read-only mount; `null` reads the dashboards API cache, which edits patch. */
	readOnlyDashboard: DashboardtypesGettableDashboardV2DTO | null;
	refetch: () => void;
	readOnly: boolean;
	/** Resolved: the host's `controls` over the defaults, writing ones off when read-only. */
	controls: DashboardControls;
	/** `null` runs panel queries on `query_range`. */
	queryRunner: QueryRunner | null;
	setEditContext: (ctx: {
		dashboardId: string;
		refetch: () => void;
		dashboard?: DashboardtypesGettableDashboardV2DTO;
		readOnly?: boolean;
		controls?: DashboardControlsInput;
		queryRunner?: QueryRunner;
	}) => void;
}

export const createEditContextSlice: StateCreator<
	DashboardStore,
	[['zustand/persist', unknown]],
	[],
	EditContextSlice
> = (set, get) => ({
	dashboardId: '',
	readOnlyDashboard: null,
	refetch: (): void => undefined,
	readOnly: false,
	controls: resolveControls(undefined, false),
	queryRunner: null,
	// Idempotent (no-op when unchanged) so it's safe to call during render.
	setEditContext: (ctx): void => {
		const prev = get();
		const readOnly = ctx.readOnly ?? false;
		const readOnlyDashboard = readOnly ? (ctx.dashboard ?? null) : null;
		// Hosts pass `controls` inline, so compare by value, not reference.
		const controls = resolveControls(ctx.controls, readOnly);
		const queryRunner = ctx.queryRunner ?? null;
		if (
			prev.dashboardId === ctx.dashboardId &&
			prev.refetch === ctx.refetch &&
			prev.readOnly === readOnly &&
			prev.readOnlyDashboard === readOnlyDashboard &&
			isEqual(prev.controls, controls) &&
			// The key identifies a runner, so an inline one doesn't re-seed on every render.
			prev.queryRunner?.key === queryRunner?.key
		) {
			return;
		}
		set({
			dashboardId: ctx.dashboardId,
			readOnlyDashboard,
			refetch: ctx.refetch,
			readOnly,
			controls,
			queryRunner,
		});
	},
});
