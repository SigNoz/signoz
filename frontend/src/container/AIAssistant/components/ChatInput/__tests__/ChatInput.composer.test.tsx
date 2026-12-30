import type { ComponentProps } from 'react';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { MAX_MESSAGE_LENGTH } from '../../../constants';
import {
	clearDrafts,
	updateDraft,
} from '../../../store/useAIAssistantDraftsStore';
import ChatInput from '../ChatInput';

const CHAT_ID = 'chat-1';

describe('ChatInput composer', () => {
	beforeEach(clearDrafts);

	it('asks the user to ask Noz', () => {
		render(
			<ChatInput
				conversationId={CHAT_ID}
				onSend={jest.fn()}
				page={null}
				onDismissPage={jest.fn()}
			/>,
		);

		expect(screen.getByTestId('ai-chat-input-textarea')).toHaveAttribute(
			'placeholder',
			'Ask Noz…',
		);
	});

	it('focuses the textarea when asked again', () => {
		const { rerender } = render(
			<ChatInput
				conversationId={CHAT_ID}
				onSend={jest.fn()}
				page={null}
				onDismissPage={jest.fn()}
				focusRequest={0}
			/>,
		);
		const textarea = screen.getByTestId('ai-chat-input-textarea');
		textarea.blur();

		rerender(
			<ChatInput
				conversationId={CHAT_ID}
				onSend={jest.fn()}
				page={null}
				onDismissPage={jest.fn()}
				focusRequest={1}
			/>,
		);

		expect(textarea).toHaveFocus();
	});

	it('keeps a draft over the limit instead of sending part of it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onSend = jest.fn() as jest.MockedFunction<
			ComponentProps<typeof ChatInput>['onSend']
		>;
		const text = 'a'.repeat(MAX_MESSAGE_LENGTH + 1);
		updateDraft(CHAT_ID, (draft) => ({ ...draft, text }));
		render(
			<ChatInput
				conversationId={CHAT_ID}
				onSend={onSend}
				page={null}
				onDismissPage={jest.fn()}
			/>,
		);

		await user.type(screen.getByTestId('ai-chat-input-textarea'), '{Enter}');

		expect(onSend).not.toHaveBeenCalled();
		expect(screen.getByTestId('ai-chat-input-textarea')).toHaveValue(text);
	});

	it('keeps the add-context button the picker is attached to once the chat loads', () => {
		const props: ComponentProps<typeof ChatInput> = {
			conversationId: CHAT_ID,
			onSend: jest.fn(),
			page: null,
			onDismissPage: jest.fn(),
		};
		const { rerender } = render(
			<ChatInput {...props} sendDisabled disabledTooltip="Wait for the chat" />,
		);
		const button = screen.getByTestId('ai-chat-input-add-context');

		rerender(<ChatInput {...props} />);

		expect(screen.getByTestId('ai-chat-input-add-context')).toBe(button);
	});

	it('lets the user type but not send while sending is blocked', async () => {
		const user = userEvent.setup();
		const onSend = jest.fn() as jest.MockedFunction<
			ComponentProps<typeof ChatInput>['onSend']
		>;
		render(
			<ChatInput
				conversationId={CHAT_ID}
				onSend={onSend}
				page={null}
				onDismissPage={jest.fn()}
				sendDisabled
			/>,
		);
		const textarea = screen.getByTestId('ai-chat-input-textarea');

		await user.type(textarea, 'next question{Enter}');

		expect(textarea).toHaveValue('next question');
		expect(onSend).not.toHaveBeenCalled();
	});
});
