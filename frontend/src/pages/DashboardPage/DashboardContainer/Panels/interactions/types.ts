import type { ReactElement, ReactNode } from 'react';
import type {
	DashboardtypesPanelDTO,
	DashboardtypesPanelSpecDTO,
	TelemetrytypesSignalDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { PANEL_TYPES } from 'constants/queryBuilder';
import type { FilterData } from 'container/QueryTable/Drilldown/drilldownUtils';
import type { BreakoutAttributeType } from 'container/QueryTable/Drilldown/types';
import type { VariableFormModel } from 'pages/DashboardPage/DashboardContainer/DashboardSettings/Variables/variableFormModel';
import type {
	VariableSelection,
	VariableSelectionMap,
} from 'pages/DashboardPage/DashboardContainer/VariablesBar/selectionTypes';
import type {
	IBuilderQuery,
	Query,
} from 'types/api/queryBuilder/queryBuilderData';

/** What a click on a panel is about, as the renderer resolved it from its own data. */
export interface InteractionContext {
	panelId: string;
	/** The clicked series' or column's query; the one the actions refine. */
	queryName: string;
	/** Picks the explorer the actions open. */
	signal: TelemetrytypesSignalDTO;
	/** The clicked point's group-by values as equality filters; empty when ungrouped. */
	filters: FilterData[];
	/** The explorer window: the clicked bucket plus a step on a time axis, else the fetched window. */
	timeRange?: { startTime: number; endTime: number };
	label?: string;
	color?: string;
	/** Tables: a group cell narrows to its own operators; a value cell takes the row. */
	cell?: { kind: 'aggregate' | 'group'; key: string; value: string | number };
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
	/** The actions for a context, rendered live under a pinned tooltip's rows. */
	renderActions: (context: InteractionContext, onClose: () => void) => ReactNode;
	/** Opens the actions in a menu at a viewport point, for a surface with no tooltip. */
	openMenu: (
		context: InteractionContext,
		anchor: { x: number; y: number },
	) => void;
}

/** What a panel's ⋮ menu knows about its panel, for a host's own items. */
export interface PanelMenuContext {
	panelId: string;
	panel: DashboardtypesPanelDTO;
	/** The panel's query in the explorers' shape, as authored: dashboard variables are not substituted. */
	query: Query;
	/** The dashboard's window, in epoch ms. */
	timeRange: { startMs: number; endMs: number };
	/** In-app navigation, as a new tab when asked. */
	navigate: (url: string, newTab: boolean) => void;
}

/** One host item in a panel's ⋮ menu. `disabledReason` disables it and shows as its tooltip. */
export type PanelMenuAction = Pick<
	Action,
	'id' | 'testId' | 'label' | 'disabledReason'
> & { icon?: ReactElement; run: () => void };

/** A host's items for a panel's ⋮ menu; return none to leave a panel's menu alone. */
export type PanelMenuActions = (context: PanelMenuContext) => PanelMenuAction[];
