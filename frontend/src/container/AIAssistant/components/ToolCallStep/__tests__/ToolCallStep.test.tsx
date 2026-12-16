import { render, screen } from 'tests/test-utils';

import type { StreamingToolCall } from '../../../types';
import ToolCallStep from '../ToolCallStep';

function makeToolCall(
	overrides: Partial<StreamingToolCall>,
): StreamingToolCall {
	return {
		toolName: 'signoz_search_logs',
		displayText: 'Searching logs',
		input: {},
		done: true,
		...overrides,
	};
}

describe('ToolCallStep connector attribution', () => {
	it('renders Datadog logo and displayText for an external Datadog tool call', () => {
		render(
			<ToolCallStep
				toolCall={makeToolCall({
					toolName: 'mcp__datadog__list_dashboards',
					displayText: 'Datadog Prod · list_dashboards',
					iconKey: 'datadog',
				})}
			/>,
		);

		expect(
			screen.getByTestId('tool-call-connector-icon-datadog'),
		).toBeInTheDocument();
		expect(screen.getByTestId('ai-activity-step-title')).toHaveTextContent(
			'Datadog Prod · list_dashboards',
		);
	});

	it('renders a generic external connector icon for non-reserved mcp__ tools without iconKey', () => {
		render(
			<ToolCallStep
				toolCall={makeToolCall({
					toolName: 'mcp__pagerduty__list_incidents',
					displayText: 'PagerDuty · list_incidents',
					iconKey: null,
				})}
			/>,
		);

		expect(
			screen.getByTestId('tool-call-connector-icon-external'),
		).toBeInTheDocument();
	});

	it('does not render an external connector icon for first-party SigNoz tools', () => {
		render(
			<ToolCallStep
				toolCall={makeToolCall({
					toolName: 'mcp__signoz__search_logs',
					displayText: 'Searching SigNoz logs',
				})}
			/>,
		);

		expect(
			screen.queryByTestId('tool-call-connector-icon-datadog'),
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('tool-call-connector-icon-external'),
		).not.toBeInTheDocument();
	});
});
