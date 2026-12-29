import type { ChipDTO } from '@signozhq/noz-client';

/** Static empty-state chips used when the contextual chips API is unavailable. */
export const EMPTY_STATE_CHIPS_FALLBACK: ChipDTO[] = [
	{
		id: 'top_errors_last_hour',
		text: 'Show me the top errors in the last hour',
	},
	{ id: 'write_log_query', text: 'Help me filter logs by service and severity' },
	{ id: 'alert_guide', text: 'How do I set up an alert for errors?' },
	{ id: 'dashboard_guide', text: 'How do I build a service dashboard?' },
	{ id: 'check_ingestion', text: 'Check which data is reaching SigNoz' },
];
