import { DraftingCompass, ScrollText } from '@signozhq/icons';
import logEvent from 'api/common/logEvent';
import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import { buildDrilldownUrl } from 'container/QueryTable/Drilldown/useBaseDrilldownNavigate';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';

import type { ActionProvider } from '../types';

/** How the logs and traces explorers read in a drilldown, by signal. */
export const EXPLORERS = {
	[TelemetrytypesSignalDTO.logs]: {
		id: 'view-logs',
		key: 'view_logs',
		label: 'View in Logs',
		event: 'viewLogs',
		icon: <ScrollText size={16} />,
	},
	[TelemetrytypesSignalDTO.traces]: {
		id: 'view-traces',
		key: 'view_traces',
		label: 'View in Traces',
		event: 'viewTraces',
		icon: <DraftingCompass size={16} />,
	},
};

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
