import type { Action, ActionEnvironment, InteractionContext } from '../types';
import { breakoutProvider } from './breakout';
import { exploreProvider } from './explore';
import { filterProvider } from './filter';
import { linksProvider } from './links';
import { variablesProvider } from './variables';

const AGGREGATE_PROVIDERS = [
	variablesProvider,
	exploreProvider,
	breakoutProvider,
	linksProvider,
];

/** Every action for a context, in menu order. A group cell offers only its operators. */
export function collectActions(
	context: InteractionContext,
	env: ActionEnvironment,
): Action[] {
	if (context.cell?.kind === 'group') {
		return filterProvider(context, env);
	}
	return AGGREGATE_PROVIDERS.flatMap((provider) => provider(context, env));
}
