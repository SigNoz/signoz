import { Drawer } from '@signozhq/ui/drawer';
import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import ChatInput from '../../components/ChatInput';
import { clearDrafts } from '../../store/useAIAssistantDraftsStore';
import { useAIAssistantStore } from '../../store/useAIAssistantStore';
import AIAssistantModal from '../AIAssistantModal';

jest.mock('../../ConversationView', () => ({
	__esModule: true,
	default: (): JSX.Element => (
		<ChatInput
			conversationId="conv-1"
			onSend={jest.fn()}
			page={null}
			onDismissPage={jest.fn()}
		/>
	),
}));

type OnClose = jest.MockedFunction<() => void>;

function renderOverDrawer(): OnClose {
	const onClose = jest.fn() as OnClose;
	render(
		<>
			<Drawer type="inspector" stack="overlay" open onClose={onClose} title="Log">
				Log body
			</Drawer>
			<AIAssistantModal />
		</>,
	);
	act(() => useAIAssistantStore.getState().openModal());
	return onClose;
}

describe('AIAssistantModal', () => {
	beforeEach(clearDrafts);

	afterEach(() => {
		act(() => useAIAssistantStore.getState().closeModal());
	});

	it('closes alone on Escape, leaving the drawer behind it open', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onClose = renderOverDrawer();

		await user.click(screen.getByTestId('ai-chat-input-textarea'));
		await user.keyboard('{Escape}');

		expect(screen.queryByTestId('ai-assistant-modal')).not.toBeInTheDocument();
		expect(onClose).not.toHaveBeenCalled();
	});

	it('closes alone on Escape when the focus is outside it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onClose = renderOverDrawer();

		act(() => screen.getByTestId('ai-chat-input-textarea').blur());
		await user.keyboard('{Escape}');

		expect(screen.queryByTestId('ai-assistant-modal')).not.toBeInTheDocument();
		expect(onClose).not.toHaveBeenCalled();
	});

	it('keeps the unsent prompt on Escape in the context search', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderOverDrawer();

		await user.type(
			screen.getByTestId('ai-chat-input-textarea'),
			'why is it slow',
		);
		await user.click(screen.getByTestId('ai-chat-input-add-context'));
		await user.type(await screen.findByTestId('ai-context-search'), '{Escape}');

		expect(screen.getByTestId('ai-chat-input-textarea')).toHaveValue(
			'why is it slow',
		);
	});

	it('closes only the context picker on Escape after typing @', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderOverDrawer();

		await user.type(screen.getByTestId('ai-chat-input-textarea'), '@');
		await screen.findByTestId('ai-context-search');
		await user.type(screen.getByTestId('ai-chat-input-textarea'), '{Escape}', {
			skipClick: true,
		});

		expect(screen.getByTestId('ai-chat-input-textarea')).toHaveValue('@');
	});
});
