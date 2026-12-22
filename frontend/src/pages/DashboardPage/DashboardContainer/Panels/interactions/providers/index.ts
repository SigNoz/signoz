import type { PanelKind } from '../../types/panelKind';
import type {
	Action,
	ActionEnvironment,
	ActionProvider,
	InteractionContext,
} from '../types';
import { breakoutProvider } from './breakout';
import { exploreProvider } from './explore';
import { filterProvider } from './filter';
import { linksProvider } from './links';
import { variablesProvider } from './variables';

/** What the panel offers its actions. */
export interface ActionScope {
	panelId: string;
	kind: PanelKind;
	/** The panel has a builder query that runs. */
	hasBuilderQuery: boolean;
}

/** Which click a source answers: a value, or a table's group cell. */
export type ActionTarget = 'aggregate' | 'group';

/** A provider and the panels it applies to. */
export interface ActionSource {
	/** Unique in the list; how a host finds a built-in one to drop or move. */
	id: string;
	provide: ActionProvider;
	/**
	 * Refines the builder query, so the panel needs one that runs. A source
	 * without it also needs the kind's click resolver to return a context for a
	 * query that is not a builder query; none does yet.
	 */
	needsBuilderQuery: boolean;
	/** Every kind with actions when absent. */
	kinds?: PanelKind[];
	/** Every panel when absent. Scopes it by id, so other panels are not armed for it. */
	panels?: string[];
	/** `aggregate` when absent. A group cell offers only its own sources. */
	target?: ActionTarget;
}

/** The built-in sources, in menu order. */
export const DEFAULT_DRILLDOWN_ACTIONS: readonly ActionSource[] = [
	{ id: 'variables', provide: variablesProvider, needsBuilderQuery: true },
	{ id: 'explore', provide: exploreProvider, needsBuilderQuery: true },
	{ id: 'breakout', provide: breakoutProvider, needsBuilderQuery: true },
	{ id: 'links', provide: linksProvider, needsBuilderQuery: true },
	{
		id: 'filter',
		provide: filterProvider,
		needsBuilderQuery: true,
		target: 'group',
	},
];

/**
 * A host's drilldown actions: sources in place of the built-in ones, or a
 * function of them, which also picks up built-in sources added later.
 */
export type DrilldownActionsInput =
	| readonly ActionSource[]
	| ((defaults: readonly ActionSource[]) => readonly ActionSource[]);

export function resolveDrilldownActions(
	input: DrilldownActionsInput | null | undefined,
): readonly ActionSource[] {
	if (!input) {
		return DEFAULT_DRILLDOWN_ACTIONS;
	}
	return typeof input === 'function' ? input(DEFAULT_DRILLDOWN_ACTIONS) : input;
}

export function appliesTo(source: ActionSource, scope: ActionScope): boolean {
	return (
		(!source.needsBuilderQuery || scope.hasBuilderQuery) &&
		(!source.kinds || source.kinds.includes(scope.kind)) &&
		(!source.panels || source.panels.includes(scope.panelId))
	);
}

/** Whether any action can show on the panel; the host arms its clicks only then. */
export function hasActions(
	sources: readonly ActionSource[],
	scope: ActionScope,
): boolean {
	return sources.some((source) => appliesTo(source, scope));
}

/** Every action for a context, in menu order. */
export function collectActions(
	sources: readonly ActionSource[],
	context: InteractionContext,
	env: ActionEnvironment,
	scope: ActionScope,
): Action[] {
	const target: ActionTarget =
		context.cell?.kind === 'group' ? 'group' : 'aggregate';
	return sources
		.filter(
			(source) =>
				(source.target ?? 'aggregate') === target && appliesTo(source, scope),
		)
		.flatMap((source) => source.provide(context, env));
}
