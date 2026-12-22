import { render, screen } from 'tests/test-utils';

import StreamingMessage from '../StreamingMessage';

const SUMMARIZING = 'Summarizing earlier messages…';

describe('StreamingMessage — summarizing earlier messages', () => {
	it('replaces the thinking indicator before any output', () => {
		render(
			<StreamingMessage
				conversationId="conv-1"
				events={[]}
				status="running"
				isCompacting
			/>,
		);

		expect(screen.getByText(SUMMARIZING)).toBeInTheDocument();
		expect(screen.queryByText('Thinking…')).not.toBeInTheDocument();
	});

	it('keeps streamed text visible above the status', () => {
		render(
			<StreamingMessage
				conversationId="conv-1"
				events={[{ kind: 'text', content: 'Error rate is up' }]}
				status="running"
				isCompacting
			/>,
		);

		expect(screen.getByText('Error rate is up')).toBeInTheDocument();
		expect(screen.getByText(SUMMARIZING)).toBeInTheDocument();
	});
});
