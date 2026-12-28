import { DraftingCompass, ScrollText } from '@signozhq/icons';
import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';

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
