import logEvent from 'api/common/logEvent';
import { buildDrilldownUrl } from 'container/QueryTable/Drilldown/useBaseDrilldownNavigate';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';

import type { ActionProvider } from '../types';
import { EXPLORERS } from './explorers';

/** View in Logs and Traces, on the resolved query; waits while the variables resolve. */
export const exploreProvider: ActionProvider = (context, env) =>
	Object.values(EXPLORERS).map(({ id, key, label, event, icon }) => ({
		id,
		testId: `drilldown-${id}`,
		label,
		icon,
		state: env.isResolving ? 'loading' : 'ready',
		run: (): void => {
			void logEvent(DashboardDetailEvents.DrilldownAction, { action: event });
			const url = buildDrilldownUrl(
				env.resolvedQuery,
				{
					queryName: context.queryName,
					filters: context.filters,
					timeRange: context.timeRange,
				},
				key,
			);
			if (url) {
				env.navigate(url, true);
			}
			env.close();
		},
	}));
