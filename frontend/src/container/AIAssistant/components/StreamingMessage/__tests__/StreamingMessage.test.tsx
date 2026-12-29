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
		expect(screen.queryByText(REPLY)).not.toBeInTheDocument();

		rerender(
			<StreamingMessage
				conversationId="thread-1"
				events={EVENTS}
				pendingApproval={APPROVAL}
			/>,
		);

		expect(screen.getByText(REPLY)).toBeInTheDocument();
		expect(screen.getByText('Add a p99 panel')).toBeInTheDocument();
	});

	it('does not retype a reply that was reopened', () => {
		render(<StreamingMessage conversationId="thread-1" events={EVENTS} />);

		expect(screen.getByText(REPLY)).toBeInTheDocument();
	});
});
