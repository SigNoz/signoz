import { Link } from '@signozhq/icons';
import logEvent from 'api/common/logEvent';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';

import { getDataLinks } from '../../utils/drilldown/getDataLinks';
import { resolvePanelContextLinks } from '../../utils/drilldown/resolvePanelContextLinks';
import type {
	ActionEnvironment,
	ActionProvider,
	InteractionContext,
} from '../types';

/**
 * The variables a context link's template resolves against: the dashboard
 * selections by name, the global window in ms, and the clicked point's fields,
 * `_`-prefixed so they never clash with a variable name.
 */
export function buildContextVariables(
	context: InteractionContext,
	env: ActionEnvironment,
): Record<string, string> {
	const result: Record<string, string> = {};
	Object.entries(env.variables.selection).forEach(([name, { value }]) => {
		if (value != null) {
			result[name] = Array.isArray(value) ? value.join(', ') : String(value);
		}
	});
	result.timestamp_start = String(env.timeRange.startMs);
	result.timestamp_end = String(env.timeRange.endMs);
	context.filters.forEach(({ filterKey, filterValue }) => {
		result[`_${filterKey}`] = String(filterValue);
	});
	return result;
}

/** Links the clicked point implies (a trace id) and the panel's own context links. */
export const linksProvider: ActionProvider = (context, env) => {
	const open = (url: string, newTab: boolean): void => {
		void logEvent(DashboardDetailEvents.DrilldownAction, {
			action: 'contextLink',
		});
		env.openUrl(url, newTab);
		env.close();
	};
	return [
		...getDataLinks(context.filters).map((link) => ({
			id: `data-link:${link.id}`,
			testId: 'drilldown-data-link',
			label: link.label,
			icon: <Link size={16} />,
			run: (): void => open(link.url, true),
		})),
		...resolvePanelContextLinks(
			env.links,
			buildContextVariables(context, env),
		).map((link) => ({
			id: `context-link:${link.id}`,
			testId: `drilldown-context-link-${link.id}`,
			label: link.label,
			icon: <Link size={16} />,
			run: (): void => open(link.url, link.targetBlank),
		})),
	];
};
