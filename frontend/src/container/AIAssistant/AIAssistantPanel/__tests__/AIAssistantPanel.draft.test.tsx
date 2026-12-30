import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import { serveDashboards } from '../../components/ChatInput/__tests__/__fixtures__/dashboardsList';
import { clearDrafts } from '../../store/useAIAssistantDraftsStore';
import {
	type AIAssistantStore,
	openAIAssistant,
	useAIAssistantStore,
} from '../../store/useAIAssistantStore';
import type { Conversation } from '../../types';
import AIAssistantPanel from '../AIAssistantPanel';

const CHAT_ID = 'chat-1';
const OTHER_CHAT_ID = 'chat-2';
const DRAFT = 'Why is checkout slow';
const DASHBOARD_NAME = 'Checkout overview';

const storeSend = useAIAssistantStore.getState().sendMessage;

function chat(id: string): Conversation {
	return {
		id,
		threadId: id,
		messages: [{ id: `${id}-m1`, role: 'user', content: 'Hi', createdAt: 0 }],
		createdAt: 0,
	};
}

function getComposer(): HTMLElement {
	return screen.getByTestId('ai-chat-input-textarea');
}

async function minimizeAndReopen(
	user: ReturnType<typeof userEvent.setup>,
): Promise<void> {
	await user.click(screen.getByTestId('ai-assistant-panel-minimize'));
	act(() => openAIAssistant());
}

describe('AIAssistantPanel — unsent message', () => {
	beforeEach(() => {
		clearDrafts();
		useAIAssistantStore.setState({
			conversations: {
				[CHAT_ID]: chat(CHAT_ID),
				[OTHER_CHAT_ID]: chat(OTHER_CHAT_ID),
			},
			activeConversationId: CHAT_ID,
			isDrawerOpen: true,
		});
	});

	afterEach(() => {
		useAIAssistantStore.setState({ sendMessage: storeSend });
	});

	it('comes back after a minimize, ready to be finished', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<AIAssistantPanel />);
		await user.type(getComposer(), DRAFT);

		await minimizeAndReopen(user);
		await user.keyboard('?');

		expect(getComposer()).toHaveValue(`${DRAFT}?`);
	});

	it('brings its picked resources back too', async () => {
		serveDashboards([DASHBOARD_NAME]);
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<AIAssistantPanel />);
		await user.click(screen.getByTestId('ai-chat-input-add-context'));
		await user.click(
			await screen.findByTestId('ai-context-option-Dashboards-d1'),
		);

		await minimizeAndReopen(user);

		expect(screen.getByTestId('ai-context-pill')).toHaveTextContent(
			DASHBOARD_NAME,
		);
	});

	it('stays with its own chat', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<AIAssistantPanel />);
		await user.type(getComposer(), DRAFT);

		act(() =>
			useAIAssistantStore.getState().setActiveConversation(OTHER_CHAT_ID),
		);
		expect(getComposer()).toHaveValue('');

		act(() => useAIAssistantStore.getState().setActiveConversation(CHAT_ID));
		expect(getComposer()).toHaveValue(DRAFT);
	});

	it('is gone once sent', async () => {
		const sendMessage = jest.fn() as jest.MockedFunction<
			AIAssistantStore['sendMessage']
		>;
		useAIAssistantStore.setState({ sendMessage });
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<AIAssistantPanel />);
		await user.type(getComposer(), DRAFT);
		await minimizeAndReopen(user);
		await waitFor(() =>
			expect(screen.getByTestId('ai-chat-input-send')).not.toHaveAttribute(
				'aria-disabled',
				'true',
			),
		);

		await user.type(getComposer(), '{Enter}');
		await minimizeAndReopen(user);

		expect(sendMessage.mock.calls.map(([text]) => text)).toStrictEqual([DRAFT]);
		expect(getComposer()).toHaveValue('');
	});

	it('is gone after a logout', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<AIAssistantPanel />);
		await user.type(getComposer(), DRAFT);

		act(() => {
			window.dispatchEvent(new CustomEvent('LOGOUT'));
		});

		expect(getComposer()).toHaveValue('');
	});
});
