import type { ReactNode } from 'react';
import type {
	DashboardtypesPanelDTO,
	DashboardtypesPanelSpecDTO,
	TelemetrytypesSignalDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { PANEL_TYPES } from 'constants/queryBuilder';
import type { FilterData } from 'container/QueryTable/Drilldown/drilldownUtils';
import type { BreakoutAttributeType } from 'container/QueryTable/Drilldown/types';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type { VariableFormModel } from 'pages/DashboardPage/DashboardContainer/DashboardSettings/Variables/variableFormModel';
import type {
	VariableSelection,
	VariableSelectionMap,
} from 'pages/DashboardPage/DashboardContainer/VariablesBar/selectionTypes';
import type {
	IBuilderQuery,
	Query,
} from 'types/api/queryBuilder/queryBuilderData';
import type {
	PanelQueryData,
	PanelSeries,
} from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import type { BuilderQuery } from 'types/api/v5/queryRange';

/** What a click on a panel is about, as the renderer resolved it from its own data. */
export interface InteractionContext {
	panelId: string;
	/** The clicked series' or column's query; the one the actions refine. */
	queryName: string;
	/** What the clicked data is made of; unset on a formula over mixed signals. */
	signal?: TelemetrytypesSignalDTO;
	/** The clicked point's group-by values as equality filters; empty when ungrouped. */
	filters: FilterData[];
	/** The explorer window: the clicked bucket plus a step on a time axis, else the fetched window. */
	timeRange?: { startTime: number; endTime: number };
	label?: string;
	color?: string;
	/** Tables: a group cell narrows to its own operators; a value cell takes the row. */
	cell?: {
		kind: 'aggregate' | 'group';
		key: string;
		value: FilterData['filterValue'];
	};
}

/**
 * Opens the View modal on a refined query. In the grid this navigates to the
 * modal seeded with the query; inside the modal it refines the view in place.
 */
export type OpenDrilldownView = (
	panelId: string,
	query: Query,
	panelType: PANEL_TYPES,
) => void;

/** One entry of the action list. A `children` or `breakout` entry opens a stack instead of running. */
export interface Action {
	/** Unique in its list. */
	id: string;
	/** On the label, for tests. */
	testId?: string;
	label: ReactNode;
	icon?: ReactNode;
	state?: 'ready' | 'loading' | 'disabled';
	/** Why the action can't run; shown as a tooltip on the disabled entry. */
	disabledReason?: string;
	run?: () => void;
	children?: Action[];
	breakout?: {
		queryData: IBuilderQuery;
		onPick: (groupBy: BreakoutAttributeType) => void;
	};
}

/** Everything a provider may touch, handed in by the host so providers stay plain functions. */
export interface ActionEnvironment {
	dashboardId: string;
	panelType: PANEL_TYPES;
	links: DashboardtypesPanelSpecDTO['links'];
	/** The panel's query in the explorers' shape. */
	query: Query;
	/** `query` with the dashboard variables substituted; `query` itself until that resolves. */
	resolvedQuery: Query;
	isResolving: boolean;
	openView: OpenDrilldownView;
	/** In-app navigation, as a new tab when asked. */
	navigate: (url: string, newTab: boolean) => void;
	/** A link's URL, in-app or not. */
	openUrl: (url: string, newTab: boolean) => void;
	/** The global window, in epoch ms. */
	timeRange: { startMs: number; endMs: number };
	variables: {
		/** Every dashboard variable, dynamic ones included. */
		all: VariableFormModel[];
		selection: VariableSelectionMap;
		setSelection: (name: string, next: VariableSelection) => void;
		create: (
			model: VariableFormModel,
			initial: VariableSelection,
		) => Promise<void>;
		isEditable: boolean;
		editDisabledTooltip?: string;
	};
	/** Closes whatever shows the actions. */
	close: () => void;
}

export type ActionProvider = (
	context: InteractionContext,
	env: ActionEnvironment,
) => Action[];

/** What a renderer gets from its host when its clicks have actions. */
export interface PanelInteractions {
	/** Whether a click on this context has any action; without one it shouldn't hint or pin. */
	hasActions: (context: InteractionContext) => boolean;
	/** The actions for a context, rendered live under a pinned tooltip's rows. */
	renderActions: (context: InteractionContext, onClose: () => void) => ReactNode;
	/** Opens the actions in a menu at a viewport point, for a surface with no tooltip. */
	openMenu: (
		context: InteractionContext,
		anchor: { x: number; y: number },
	) => void;
}

export interface UseBreakoutOptionsReturn {
	options: BreakoutAttributeType[];
	isFetching: boolean;
	isError: boolean;
}

export interface UseActionEnvironmentArgs {
	panel: DashboardtypesPanelDTO;
	panelId: string;
	/** Defaults to opening the View modal; the modal refines in place. */
	openView?: OpenDrilldownView;
	close: () => void;
}

export interface UsePanelInteractionHostReturn {
	/** What the renderer arms its clicks with; absent when the panel has no actions. */
	interactions: PanelInteractions | undefined;
	/** The actions menu, rendered by the host beside the panel. */
	menu: ReactNode;
}

export interface UseResolvedPanelQueryReturn {
	resolvedQuery: Query;
	isResolving: boolean;
}

export type UseSeriesTooltipActionsReturn =
	| ((click: ChartClickData, dismiss: () => void) => ReactNode)
	| undefined;

export interface UseSeriesTooltipActionsArgs {
	interactions: PanelInteractions | undefined;
	panelId: string;
	series: PanelSeries[];
	builderQueries: BuilderQuery[];
	response: PanelQueryData['response'];
}
