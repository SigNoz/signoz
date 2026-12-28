import { isValidQueryName } from 'container/QueryTable/Drilldown/drilldownUtils';

import type { Action, ActionEnvironment, InteractionContext } from '../types';
import { DEFAULT_DRILLDOWN_SOURCES } from './constants';
import type {
	ActionScope,
	ActionSource,
	ActionTarget,
	DrilldownActionsInput,
} from './types';

export function resolveDrilldownSources(
	input: DrilldownActionsInput | null | undefined,
): readonly ActionSource[] {
	if (!input) {
		return DEFAULT_DRILLDOWN_SOURCES;
	}
	return typeof input === 'function' ? input(DEFAULT_DRILLDOWN_SOURCES) : input;
}

export function appliesTo(source: ActionSource, scope: ActionScope): boolean {
	return (
		(!source.needsBuilderQuery || scope.hasBuilderQuery) &&
		(!source.kinds || source.kinds.includes(scope.kind))
	);
}

/** Whether any action can show on the panel; the host arms its clicks only then. */
export function hasActions(
	sources: readonly ActionSource[],
	scope: ActionScope,
): boolean {
	return sources.some((source) => appliesTo(source, scope));
}

/** The sources that answer a click. */
export function sourcesForClick(
	sources: readonly ActionSource[],
	context: InteractionContext,
	scope: ActionScope,
): ActionSource[] {
	const target: ActionTarget =
		context.cell?.kind === 'group' ? 'group' : 'aggregate';
	return sources.filter(
		(source) =>
			(source.target ?? 'aggregate') === target &&
			(!source.needsBuilderQuery || isValidQueryName(context.queryName)) &&
			appliesTo(source, scope),
	);
}

/** Every action for a context, in menu order. */
export function collectActions(
	sources: readonly ActionSource[],
	context: InteractionContext,
	env: ActionEnvironment,
	scope: ActionScope,
): Action[] {
	return sourcesForClick(sources, context, scope).flatMap((source) =>
		source.provide(context, env),
	);
}
