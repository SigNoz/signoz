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
	kind: PanelKind;
	/** The panel has a builder query that runs. */
	hasBuilderQuery: boolean;
}

/** A provider and the panels it applies to. */
export interface ActionSource {
	provide: ActionProvider;
	/**
	 * Refines the builder query, so the panel needs one that runs. A source
	 * without it also needs the kind's click resolver to return a context for a
	 * query that is not a builder query; none does yet.
	 */
	needsBuilderQuery: boolean;
	/** Every kind with actions when absent. */
	kinds?: PanelKind[];
}

const AGGREGATE_SOURCES: ActionSource[] = [
	{ provide: variablesProvider, needsBuilderQuery: true },
	{ provide: exploreProvider, needsBuilderQuery: true },
	{ provide: breakoutProvider, needsBuilderQuery: true },
	{ provide: linksProvider, needsBuilderQuery: true },
];

const GROUP_CELL_SOURCES: ActionSource[] = [
	{ provide: filterProvider, needsBuilderQuery: true },
];

export function appliesTo(source: ActionSource, scope: ActionScope): boolean {
	return (
		(!source.needsBuilderQuery || scope.hasBuilderQuery) &&
		(!source.kinds || source.kinds.includes(scope.kind))
	);
}

/** Whether any action can show on the panel; the host arms its clicks only then. */
export function hasActions(scope: ActionScope): boolean {
	return [...AGGREGATE_SOURCES, ...GROUP_CELL_SOURCES].some((source) =>
		appliesTo(source, scope),
	);
}

/** Every action for a context, in menu order. A group cell offers only its operators. */
export function collectActions(
	context: InteractionContext,
	env: ActionEnvironment,
	scope: ActionScope,
): Action[] {
	const sources =
		context.cell?.kind === 'group' ? GROUP_CELL_SOURCES : AGGREGATE_SOURCES;
	return sources
		.filter((source) => appliesTo(source, scope))
		.flatMap((source) => source.provide(context, env));
}
