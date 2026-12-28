import { render, screen } from 'tests/test-utils';

import StreamingMessage from '../StreamingMessage';
import { COMPACTING_LABEL } from '../constants';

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

		expect(screen.getByTestId('ai-compacting-status')).toHaveTextContent(
			COMPACTING_LABEL,
		);
		expect(screen.queryByTestId('ai-streaming-status')).not.toBeInTheDocument();
	});

	it('keeps streamed text visible alongside the status', () => {
		render(
			<StreamingMessage
				conversationId="conv-1"
				events={[{ kind: 'text', content: 'Error rate is up' }]}
				status="running"
				isCompacting
			/>,
		);

		expect(screen.getByText('Error rate is up')).toBeInTheDocument();
		expect(screen.getByTestId('ai-compacting-status')).toHaveTextContent(
			COMPACTING_LABEL,
		);
	});

	it('replaces the typing dots after a steering message', () => {
		render(
			<StreamingMessage
				conversationId="conv-1"
				events={[{ kind: 'steering', inputId: 'guide', content: 'Use UTC' }]}
				status="running"
				isCompacting
			/>,
		);

		expect(screen.getByTestId('ai-compacting-status')).toBeInTheDocument();
		expect(screen.queryByTestId('ai-typing-dots')).not.toBeInTheDocument();
	});

	it('announces the status in a region that exists before it starts', () => {
		const { rerender } = render(
			<StreamingMessage conversationId="conv-1" events={[]} status="running" />,
		);
		const region = screen.getByTestId('ai-compacting-announcement');
		expect(region).toBeEmptyDOMElement();

		rerender(
			<StreamingMessage
				conversationId="conv-1"
				events={[]}
				status="running"
				isCompacting
			/>,
		);

		expect(screen.getByTestId('ai-compacting-announcement')).toBe(region);
		expect(region).toHaveTextContent(COMPACTING_LABEL);
	});
});
