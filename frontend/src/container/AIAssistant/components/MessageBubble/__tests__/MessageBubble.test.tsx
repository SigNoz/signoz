import { render, screen, userEvent, within } from 'tests/test-utils';
import { ErrorCodeDTO, RetryActionDTO } from '@signozhq/noz-client';

import { Message, SteeringBlock } from '../../../types';
import StreamingMessage from '../../StreamingMessage';
import MessageBubble from '../MessageBubble';

function errorMessage(overrides: Partial<Message> = {}): Message {
	return {
		id: 'err-1',
		role: 'assistant',
		content: 'This conversation is still finishing a previous response.',
		isError: true,
		errorCode: ErrorCodeDTO.thread_busy,
		retryAction: RetryActionDTO.manual,
		createdAt: 0,
		...overrides,
	};
}

const retryButton = (): HTMLElement | null =>
	screen.queryByRole('button', { name: /retry/i });

describe('MessageBubble — error rendering', () => {
	it('shows a Retry button for a manual error and invokes onRetry on click', async () => {
		const onRetry = jest.fn();
		render(<MessageBubble message={errorMessage()} onRetry={onRetry} />);

		// Error copy is rendered, and the feedback bar is suppressed on errors.
		expect(
			screen.getByText(/still finishing a previous response/i),
		).toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: /copy message/i }),
		).not.toBeInTheDocument();

		const button = retryButton();
		expect(button).toBeInTheDocument();
		await userEvent.click(button as HTMLElement);
		expect(onRetry).toHaveBeenCalledTimes(1);
	});

	it('hides the Retry button when retryAction is none', () => {
		render(
			<MessageBubble
				message={errorMessage({ retryAction: RetryActionDTO.none })}
				onRetry={jest.fn()}
			/>,
		);
		expect(retryButton()).not.toBeInTheDocument();
	});

	it('hides the Retry button when retryAction is auto', () => {
		render(
			<MessageBubble
				message={errorMessage({ retryAction: RetryActionDTO.auto })}
				onRetry={jest.fn()}
			/>,
		);
		expect(retryButton()).not.toBeInTheDocument();
	});

	it('hides the Retry button when no onRetry handler is provided', () => {
		render(<MessageBubble message={errorMessage()} />);
		expect(retryButton()).not.toBeInTheDocument();
	});
});

it('shows a correction without feedback controls when there is no reply to rate', () => {
	render(
		<MessageBubble
			message={{
				id: 'stopped',
				role: 'assistant',
				content: '',
				blocks: [{ type: 'steering', inputId: 'guide', content: 'Skip retries.' }],
				createdAt: 0,
			}}
		/>,
	);

	expect(screen.getByTestId('ai-steering-guide')).toHaveTextContent(
		'Skip retries.',
	);
	expect(screen.queryByLabelText('Copy message')).not.toBeInTheDocument();
});

it('keeps the selected resource with a correction as the reply finishes', () => {
	const correction: Omit<SteeringBlock, 'type'> = {
		inputId: 'guide',
		content: 'Check this service instead.',
		mentions: [
			{
				kind: 'service',
				resourceId: 'payments',
				resourceName: 'Payment API',
			},
		],
	};
	const { rerender } = render(
		<StreamingMessage
			conversationId="thread"
			events={[{ kind: 'steering', ...correction }]}
		/>,
	);

	expect(
		within(screen.getByTestId('ai-steering-guide')).getByTestId(
			'ai-context-pill',
		),
	).toHaveAttribute('title', 'Service: Payment API');

	rerender(
		<MessageBubble
			message={{
				id: 'reply',
				role: 'assistant',
				content: '',
				blocks: [{ type: 'steering', ...correction }],
				createdAt: 0,
			}}
		/>,
	);

	expect(
		within(screen.getByTestId('ai-steering-guide')).getByTestId(
			'ai-context-pill',
		),
	).toHaveAttribute('title', 'Service: Payment API');
});

it('shows steering as plain user text between saved reply blocks', () => {
	render(
		<MessageBubble
			message={{
				id: 'reply',
				role: 'assistant',
				content: 'Checking. Found one issue.',
				createdAt: 1,
				blocks: [
					{ type: 'text', content: 'Checking.' },
					{ type: 'steering', inputId: 'step', content: 'Only **checkout**' },
					{ type: 'text', content: 'Found one issue.' },
				],
			}}
		/>,
	);
	expect(screen.getByTestId('ai-message-reply')).toHaveTextContent(
		'Checking.Only **checkout**Found one issue.',
	);
});

describe('MessageBubble — added contexts', () => {
	it('shows the resources a question was @-picked with, not the page it came from', () => {
		render(
			<MessageBubble
				message={{
					id: 'q-1',
					role: 'user',
					content: 'Why is checkout slow?',
					context: {
						page: { surface: 'log.explorer' },
						mentions: [
							{
								kind: 'dashboard',
								resourceId: 'dash-1',
								resourceName: 'Checkout latency',
							},
						],
					},
					createdAt: 0,
				}}
			/>,
		);

		const added = screen.getByTestId('ai-added-contexts');
		expect(added).toHaveTextContent(
			'Dashboard :Checkout latencyadded to context',
		);
		expect(added).not.toHaveTextContent('Logs');
	});
});
