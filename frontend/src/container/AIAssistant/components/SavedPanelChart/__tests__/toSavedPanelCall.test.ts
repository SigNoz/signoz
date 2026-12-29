import type { StreamingToolCall } from '../../../types';
import { toSavedPanelCall } from '../toSavedPanelCall';

const NOTE =
	'window queried: 2026-08-28T13:30:00Z to 2026-08-28T14:30:00Z (Unix ms 1787923800000 to 1787927400000)';

const toolCall = (
	overrides: Partial<StreamingToolCall> = {},
): StreamingToolCall => ({
	toolName: 'mcp__signoz__signoz_query_dashboard_panel',
	input: { dashboardId: 'dash-1', panel: 'p99 latency', timeRange: '1h' },
	result: {
		content: [{ type: 'text', text: `{"dashboard":{},"notes":["${NOTE}"],…` }],
	},
	done: true,
	...overrides,
});

describe('toSavedPanelCall', () => {
	it('reads the panel from the input and the window from a cut result', () => {
		expect(toSavedPanelCall(toolCall())).toStrictEqual({
			input: { dashboardId: 'dash-1', panel: 'p99 latency' },
			window: { startMs: 1787923800000, endMs: 1787927400000 },
		});
	});

	it.each([
		['another SigNoz tool', { toolName: 'mcp__signoz__signoz_get_dashboard' }],
		[
			'the same tool name on an external connector',
			{ toolName: 'mcp__acme__signoz_query_dashboard_panel' },
		],
		['a call still running', { result: undefined, done: false }],
		['a failed call', { result: { text: 'panel "p99" was not found' } }],
		['an input without a panel', { input: { dashboardId: 'dash-1' } }],
	])('ignores %s', (_name, overrides) => {
		expect(toSavedPanelCall(toolCall(overrides))).toBeNull();
	});
});
