import {
	ApprovalActionTypeDTO,
	type ApprovalEventDTO,
} from '@signozhq/noz-client';
import { render, screen } from 'tests/test-utils';

import { StreamingEventItem } from '../../../types';
import StreamingMessage from '../StreamingMessage';

const REPLY = 'I can add a p99 latency panel to the checkout dashboard.';
const EVENTS: StreamingEventItem[] = [{ kind: 'text', content: REPLY }];
const APPROVAL: ApprovalEventDTO = {
	type: 'approval',
	executionId: 'exec-1',
	approvalId: 'approval-1',
	actionType: ApprovalActionTypeDTO.modify,
	resourceType: 'dashboard',
	summary: 'Add a p99 panel',
};

describe('StreamingMessage', () => {
	it('types a live reply, then shows all of it with the approval card', () => {
		const { rerender } = render(
			<StreamingMessage conversationId="thread-1" events={[]} />,
		);
		rerender(<StreamingMessage conversationId="thread-1" events={EVENTS} />);
		expect(screen.getByTestId('streaming-message')).not.toHaveTextContent(REPLY);

		rerender(
			<StreamingMessage
				conversationId="thread-1"
				events={EVENTS}
				pendingApproval={APPROVAL}
			/>,
		);

		expect(screen.getByTestId('streaming-message')).toHaveTextContent(REPLY);
		expect(screen.getByTestId('approval-summary')).toHaveTextContent(
			'Add a p99 panel',
		);
	});

	it('types a reopened reply that starts over after a retry', () => {
		const { rerender } = render(
			<StreamingMessage conversationId="thread-1" events={EVENTS} />,
		);
		rerender(<StreamingMessage conversationId="thread-1" events={[]} />);
		rerender(<StreamingMessage conversationId="thread-1" events={EVENTS} />);

		expect(screen.getByTestId('streaming-message')).not.toHaveTextContent(REPLY);
	});

	it('shows a reopened reply at once and types what arrives next', () => {
		const { rerender } = render(
			<StreamingMessage conversationId="thread-1" events={EVENTS} />,
		);
		expect(screen.getByTestId('streaming-message')).toHaveTextContent(REPLY);

		const next = 'It will use the checkout service.';
		rerender(
			<StreamingMessage
				conversationId="thread-1"
				events={[{ kind: 'text', content: `${REPLY} ${next}` }]}
			/>,
		);

		expect(screen.getByTestId('streaming-message')).toHaveTextContent(REPLY);
		expect(screen.getByTestId('streaming-message')).not.toHaveTextContent(next);
	});
});
