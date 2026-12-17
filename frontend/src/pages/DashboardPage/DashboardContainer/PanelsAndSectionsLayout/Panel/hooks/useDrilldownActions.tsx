import { useCallback, useEffect, useMemo, useState } from 'react';
import logEvent from 'api/common/logEvent';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import { getAggregateColumnHeader } from 'container/QueryTable/Drilldown/drilldownUtils';
import type { FilterData } from 'container/QueryTable/Drilldown/drilldownUtils';
import useBaseDrilldownNavigate from 'container/QueryTable/Drilldown/useBaseDrilldownNavigate';
import {
	foldAISlot,
	isBuilderQueryType,
	toSlotQuery,
} from 'lib/query/builderSlot';
import { useDashboardControl } from 'pages/DashboardPage/DashboardContainer/controls/useDashboardControl';
import { requireQueryPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/capabilities';
import { getPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/registry';
import type {
	DrilldownContext,
	OpenDrilldownView,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/drilldown';
import { toPanelType } from 'pages/DashboardPage/DashboardContainer/Panels/types/panelKind';
import { buildAggregateData } from 'pages/DashboardPage/DashboardContainer/Panels/utils/drilldown/buildAggregateData';
import { getDataLinks } from 'pages/DashboardPage/DashboardContainer/Panels/utils/drilldown/getDataLinks';
import { resolvePanelContextLinks } from 'pages/DashboardPage/DashboardContainer/Panels/utils/drilldown/resolvePanelContextLinks';
import { dynamicSignalFromQuerySignal } from 'pages/DashboardPage/DashboardContainer/Panels/utils/drilldown/signal';
import { getBuilderQueries } from 'pages/DashboardPage/DashboardContainer/Panels/utils/getBuilderQueries';
import { getPanelQueryType } from 'pages/DashboardPage/DashboardContainer/Panels/utils/getPanelQueryType';
import { fromPerses } from 'pages/DashboardPage/DashboardContainer/queryV5/persesQueryAdapters';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { openInNewTab } from 'utils/navigation';

import {
	useDrilldownBreakout,
	type UseDrilldownBreakoutApi,
} from './useDrilldownBreakout';
import { useDrilldownContextVariables } from './useDrilldownContextVariables';
import {
	type DrilldownVariableAction,
	useDrilldownDashboardVariables,
} from './useDrilldownDashboardVariables';
import {
	useDrilldownFilter,
	type UseDrilldownFilterApi,
} from './useDrilldownFilter';
import { useResolvedDrilldownQuery } from './useResolvedDrilldownQuery';
import { useViewPanel } from './useViewPanel';

/** Which stack of actions a presenter shows. */
export enum DrilldownView {
	Main = 'main',
	Breakout = 'breakout',
	Variables = 'variables',
}

export interface DrilldownLink {
	id: string;
	label: string;
	url: string;
	targetBlank: boolean;
}

/**
 * Everything a presenter needs to offer drilldown for one context: the actions, the stack
 * in view, and the data each stack lists. No popover, no tooltip: the panel's context menu
 * and the chart tooltip both render from this.
 */
export interface DrilldownActions {
	/** Whether the panel can drill at all: a builder query the kind lets us refine. */
	isEnabled: boolean;
	context: DrilldownContext | null;
	/** The series label, else the clicked query's aggregation expression. */
	title: string;
	view: DrilldownView;
	setView: (view: DrilldownView) => void;
	/** View in Logs / Traces. Disabled while dashboard variables resolve. */
	viewLogs: () => void;
	viewTraces: () => void;
	isResolving: boolean;
	breakout: UseDrilldownBreakoutApi;
	variables: DrilldownVariableAction[];
	filter: UseDrilldownFilterApi;
	/** Auto links from the clicked point, then the panel's context links, resolved. */
	links: DrilldownLink[];
	openLink: (link: DrilldownLink) => void;
	/** The panel's V5→V1 query, for presenters that still render V1 pickers. */
	v1Query: Query;
}

export interface UseDrilldownActionsArgs {
	panel: DashboardtypesPanelDTO;
	panelId: string;
	context: DrilldownContext | null;
	/** How filter-by-value / breakout hand off the refined query. Defaults to the View modal. */
	openDrilldownView?: OpenDrilldownView;
	/** An action navigated or applied: the presenter closes. */
	onDone: () => void;
}

const EMPTY_FILTERS: FilterData[] = [];

/** The headless drilldown engine: gating, the stack in view, and every action for a context. */
export function useDrilldownActions({
	panel,
	panelId,
	context,
	openDrilldownView,
	onDone,
}: UseDrilldownActionsArgs): DrilldownActions {
	const kind = panel.spec.plugin.kind;
	const panelType = toPanelType(kind);
	const queries = panel.spec.queries;

	// Drilldown only for builder-authored panels with a query to drill into (PromQL /
	// ClickHouse have no builder context to refine). A panel whose builder queries
	// are all disabled draws only formulas, which have no series to drill into.
	const isDrilldownVisible = useDashboardControl('panelActions.drilldown');
	const isEnabled = useMemo(() => {
		const queryType = getPanelQueryType(panel);
		return (
			isDrilldownVisible &&
			getPanelDefinition(kind).actions.drilldown &&
			!!queryType &&
			isBuilderQueryType(queryType) &&
			getBuilderQueries(queries).some((query) => !query.disabled)
		);
	}, [isDrilldownVisible, kind, panel, queries]);

	const slotQuery = useMemo(
		() => fromPerses(queries, panelType),
		[queries, panelType],
	);
	const v1Query = useMemo(() => foldAISlot(slotQuery), [slotQuery]);

	const aggregateData = useMemo(
		() => (context ? buildAggregateData(context) : null),
		[context],
	);

	// A new context starts on the main stack.
	const [view, setView] = useState<DrilldownView>(DrilldownView.Main);
	useEffect(() => {
		setView(DrilldownView.Main);
	}, [context]);

	const { openViewWithQuery: navigateToView } = useViewPanel();
	const openView = openDrilldownView ?? navigateToView;
	// Filter/breakout refine the request shape; the View edits the panel's own slots.
	const openViewWithQuery = useCallback<OpenDrilldownView>(
		(viewPanelId, query, viewPanelType) =>
			openView(viewPanelId, toSlotQuery(query, slotQuery), viewPanelType),
		[openView, slotQuery],
	);

	const breakout = useDrilldownBreakout({
		panelId,
		v1Query,
		panelType,
		aggregateData,
		openViewWithQuery,
		onClose: onDone,
	});

	const filter = useDrilldownFilter({
		context,
		v1Query,
		panelId,
		panelType,
		openViewWithQuery,
		onClose: onDone,
	});

	const { actions: variables } = useDrilldownDashboardVariables({
		filters: context?.filters ?? EMPTY_FILTERS,
		signal: dynamicSignalFromQuerySignal(context?.signal),
		onClose: onDone,
	});

	// Only an aggregate context navigates to an explorer, so only it resolves variables;
	// filter/breakout open the View modal, which resolves at query-run time.
	const isAggregate = !!context && !filter.isGroupColumnClick;
	const { resolvedQuery, isResolving } = useResolvedDrilldownQuery({
		queries,
		panelKind: kind,
		queryCapabilities: requireQueryPanelDefinition(kind).queryCapabilities,
		v1Query,
		enabled: isAggregate,
	});
	const navigate = useBaseDrilldownNavigate({
		resolvedQuery,
		aggregateData,
		callback: onDone,
	});
	const viewLogs = useCallback((): void => {
		if (isResolving) {
			return;
		}
		void logEvent(DashboardDetailEvents.DrilldownAction, { action: 'viewLogs' });
		navigate('view_logs');
	}, [isResolving, navigate]);
	const viewTraces = useCallback((): void => {
		if (isResolving) {
			return;
		}
		void logEvent(DashboardDetailEvents.DrilldownAction, {
			action: 'viewTraces',
		});
		navigate('view_traces');
	}, [isResolving, navigate]);

	const title = useMemo(() => {
		if (!context) {
			return '';
		}
		return (
			context.label ||
			getAggregateColumnHeader(v1Query, context.queryName).aggregations
		);
	}, [context, v1Query]);

	const processedVariables = useDrilldownContextVariables(context);
	const links = useMemo<DrilldownLink[]>(
		() => [
			...getDataLinks(context?.filters ?? EMPTY_FILTERS).map((link) => ({
				...link,
				targetBlank: true,
			})),
			...resolvePanelContextLinks(panel.spec.links, processedVariables),
		],
		[context?.filters, panel.spec.links, processedVariables],
	);
	const openLink = useCallback(
		(link: DrilldownLink): void => {
			void logEvent(DashboardDetailEvents.DrilldownAction, {
				action: 'contextLink',
			});
			openInNewTab(link.url, link.targetBlank);
			onDone();
		},
		[onDone],
	);

	return {
		isEnabled,
		context,
		title,
		view,
		setView,
		viewLogs,
		viewTraces,
		isResolving,
		breakout,
		variables,
		filter,
		links,
		openLink,
		v1Query,
	};
}
