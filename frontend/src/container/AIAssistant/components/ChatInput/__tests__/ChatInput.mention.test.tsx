import { render, screen, userEvent } from 'tests/test-utils';

import { clearDrafts } from '../../../store/useAIAssistantDraftsStore';
import ChatInput from '../ChatInput';

const CHAT_ID = 'chat-1';

function getComposer(): HTMLTextAreaElement {
	return screen.getByTestId<HTMLTextAreaElement>('ai-chat-input-textarea');
}

describe('ChatInput — @ mention trigger', () => {
	beforeEach(clearDrafts);

	it('opens the context picker when @ starts a word', async () => {
		render(
			<ChatInput
				conversationId={CHAT_ID}
				onSend={jest.fn()}
				page={null}
				onDismissPage={jest.fn()}
			/>,
		);

		await userEvent.type(getComposer(), 'check @');

		await expect(
			screen.findByTestId('ai-context-search'),
		).resolves.toBeInTheDocument();
	});

	it('keeps typing an email without opening the context picker', async () => {
		render(
			<ChatInput
				conversationId={CHAT_ID}
				onSend={jest.fn()}
				page={null}
				onDismissPage={jest.fn()}
			/>,
		);

		await userEvent.type(getComposer(), 'mail user@example.com');

		expect(getComposer()).toHaveValue('mail user@example.com');
		expect(screen.queryByTestId('ai-context-search')).not.toBeInTheDocument();
	});
});
