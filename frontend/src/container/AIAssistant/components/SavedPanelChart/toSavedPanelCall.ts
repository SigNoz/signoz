import type { PanelTimeWindow } from 'pages/DashboardPage/DashboardContainer/hooks/resolvePanelTimeWindow';

import type { StreamingToolCall } from '../../types';

import { savedPanelInputSchema } from './schemas';
import type { SavedPanelCall } from './types';

const SAVED_PANEL_TOOL_RE = /^(mcp__signoz__)?signoz_query_dashboard_panel$/;

// The tool states its window in a note; a failed call has none.
const QUERIED_WINDOW_RE = /window queried: .*?\(Unix ms (\d+) to (\d+)\)/;

function readQueriedWindow(result: unknown): PanelTimeWindow | null {
	const match = QUERIED_WINDOW_RE.exec(JSON.stringify(result) ?? '');
	return match ? { startMs: Number(match[1]), endMs: Number(match[2]) } : null;
}

/** The saved panel a tool call ran, or null for any other, unfinished or failed call. */
export function toSavedPanelCall({
	toolName,
	input,
	result,
}: StreamingToolCall): SavedPanelCall | null {
	if (!SAVED_PANEL_TOOL_RE.test(toolName)) {
		return null;
	}
	const window = readQueriedWindow(result);
	const parsed = savedPanelInputSchema.safeParse(input);
	return window && parsed.success ? { input: parsed.data, window } : null;
}
