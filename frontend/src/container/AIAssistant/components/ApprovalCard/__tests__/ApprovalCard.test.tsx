import type { ApprovalEventDTO } from '@signozhq/noz-client';
import { CONNECTOR_WRITE_ACTION_TYPE } from 'api/ai-assistant/connectors.types';
import { render, screen } from 'tests/test-utils';

import { useAIAssistantStore } from '../../../store/useAIAssistantStore';
import ApprovalCard from '../ApprovalCard';

const CONNECTOR_WRITE_APPROVAL: ApprovalEventDTO = {
	approvalId: 'appr-dd-1',
	executionId: 'exec-1',
	actionType: CONNECTOR_WRITE_ACTION_TYPE as ApprovalEventDTO['actionType'],
	resourceType: 'datadog:create_monitor',
	summary: 'Run Datadog Prod tool `create_monitor`',
	diff: {
		connector: {
			connectionId: 'conn-1',
			connectorKey: 'datadog',
			displayName: 'Datadog Prod',
			namespaceSlug: 'datadog',
			toolName: 'create_monitor',
		},
		arguments: {
			name: 'High error rate',
			api_key: '[REDACTED]',
		},
	},
};

describe('ApprovalCard for external connector_write', () => {
	const approveAction = jest.fn<Promise<void>, [string, string]>();
	const rejectAction = jest.fn<Promise<void>, [string, string]>();

	beforeEach(() => {
		approveAction.mockReset().mockResolvedValue(undefined);
		rejectAction.mockReset().mockResolvedValue(undefined);
		useAIAssistantStore.setState({
			approveAction,
			rejectAction,
			streams: {},
		});
	});

	it('renders external connector badge, Datadog logo, redacted arguments, and non-undoable note', () => {
		render(
			<ApprovalCard conversationId="conv-1" approval={CONNECTOR_WRITE_APPROVAL} />,
		);

		expect(screen.getByTestId('approval-connector-logo')).toBeInTheDocument();
		expect(screen.getByTestId('approval-header-label')).toHaveTextContent(
			'External connector action requires approval',
		);
		expect(screen.getByTestId('approval-resource-badge')).toHaveTextContent(
			'Datadog Prod · create_monitor',
		);
		expect(screen.getByTestId('approval-connector-preview')).toHaveTextContent(
			'[REDACTED]',
		);
		expect(screen.getByTestId('approval-connector-note')).toHaveTextContent(
			'Runs on the external system and cannot be undone from SigNoz.',
		);
	});
});
