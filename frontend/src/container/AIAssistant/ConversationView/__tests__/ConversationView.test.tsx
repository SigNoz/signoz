import type {
	ContextTargetRefDTO,
	ManualReferenceDTO,
	PageContextDTO,
} from '@signozhq/noz-client';
import {
	clearAssistantRoot,
	registerAssistantContext,
	setAssistantRoot,
} from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { useAIAssistantStore } from 'container/AIAssistant/store/useAIAssistantStore';
import type { SendMessageOptions } from 'container/AIAssistant/types';
import { VariantContext } from 'container/AIAssistant/VariantContext';
import {
	fireEvent,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import ConversationView from '../ConversationView';
import { CHIP_ID, CHIP_TEXT } from './conversationViewTestUtils';

const DASHBOARD_ROOT: ContextTargetRefDTO = {
	kind: 'dashboard',
	resourceId: 'dashboard-123',
	resourceName: 'Checkout dashboard',
};
const DASHBOARD_PAGE: PageContextDTO = {
	surface: 'dashboard.detail',
	root: DASHBOARD_ROOT,
};
const MENTION: ManualReferenceDTO = {
	kind: 'service',
	resourceId: 'cart',
	resourceName: 'cart',
};

jest.mock(
	'api/common/logEvent',
	() => jest.requireActual('./conversationViewTestUtils').logEventModuleMock,
);
jest.mock(
	'container/AIAssistant/hooks/useAIAssistantAnalyticsContext',
	() =>
		jest.requireActual('./conversationViewTestUtils').analyticsContextModuleMock,
);
jest.mock(
	'container/AIAssistant/components/ChatInput',
	() => jest.requireActual('./conversationViewTestUtils').chatInputModuleMock,
);
jest.mock(
	'container/AIAssistant/components/ConversationSkeleton',
	() => jest.requireActual('./conversationViewTestUtils').skeletonModuleMock,
);
jest.mock(
	'components/Noz/Noz',
	() => jest.requireActual('./conversationViewTestUtils').nozModuleMock,
);
jest.mock(
	'components/DotGrid/DotGrid',
	() => jest.requireActual('./conversationViewTestUtils').dotGridModuleMock,
);
jest.mock(
	'container/AIAssistant/components/MessageBubble',
	() =>
		jest.requireActual('./conversationViewTestUtils').messageBubbleModuleMock,
);
jest.mock(
	'container/AIAssistant/components/StreamingMessage',
	() =>
		jest.requireActual('./conversationViewTestUtils').streamingMessageModuleMock,
);
jest.mock(
	'react-virtuoso',
	() => jest.requireActual('./conversationViewTestUtils').virtuosoModuleMock,
);
jest.mock(
	'container/AIAssistant/components/VirtualizedMessages/useEmptyStateChips',
	() =>
		jest.requireActual('./conversationViewTestUtils').emptyStateChipsModuleMock,
);

const CONVERSATION_ID = 'conv-1';

function renderView(
	variant: 'panel' | 'page' | 'modal',
	initialRoute = '/dashboard/dashboard-123',
): {
	getByTestId: (id: string) => HTMLElement;
} {
	return render(
		<VariantContext.Provider value={variant}>
			<ConversationView conversationId={CONVERSATION_ID} />
		</VariantContext.Provider>,
		undefined,
		{ initialRoute },
	);
}

describe('ConversationView — sent context', () => {
	const storeSend = useAIAssistantStore.getState().sendMessage;
	let sendMessage: jest.MockedFunction<
		(text: string, options: SendMessageOptions) => Promise<void>
	>;
	let leaveDashboard: () => void;

	beforeEach(() => {
		jest.clearAllMocks();
		sendMessage = jest.fn();
		// As `useAssistantContext` does: the getter for Send, the live root for the pill.
		leaveDashboard = registerAssistantContext('dashboard', () => ({
			root: DASHBOARD_ROOT,
		}));
		setAssistantRoot('dashboard', DASHBOARD_ROOT);
		useAIAssistantStore.setState({
			conversations: {
				[CONVERSATION_ID]: {
					id: CONVERSATION_ID,
					messages: [],
					createdAt: 1,
					updatedAt: 1,
				},
			},
			streams: {},
			activeConversationId: CONVERSATION_ID,
			loadingThreadIds: [],
			sendMessage,
		});
	});

	afterEach(() => {
		leaveDashboard();
		clearAssistantRoot('dashboard');
		useAIAssistantStore.setState({ sendMessage: storeSend });
	});

	it('sends the page with a chip, as a typed message would', () => {
		const { getByTestId } = renderView('panel');

		fireEvent.click(getByTestId(`empty-state-chip-${CHIP_ID}`));

		expect(sendMessage).toHaveBeenCalledTimes(1);
		expect(sendMessage.mock.calls[0][0]).toBe(CHIP_TEXT);
		expect(sendMessage.mock.calls[0][1].context).toStrictEqual({
			page: DASHBOARD_PAGE,
		});
	});

	it('sends no page from the Noz page, which has no surface', () => {
		const { getByTestId } = renderView('page', '/ai-assistant/conv-1');

		fireEvent.click(getByTestId(`empty-state-chip-${CHIP_ID}`));

		expect(sendMessage).toHaveBeenCalledTimes(1);
		expect(sendMessage.mock.calls[0][1].context).toBeUndefined();
	});

	it('drops a dismissed page and keeps the mentions', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderView('panel');

		await user.click(screen.getByTestId('dismiss-page'));
		await user.click(screen.getByTestId('send-with-mention'));

		expect(sendMessage.mock.calls[0][1].context).toStrictEqual({
			mentions: [MENTION],
		});
	});
});

describe('ConversationView — loading', () => {
	beforeEach(() => {
		useAIAssistantStore.setState({
			conversations: {
				[CONVERSATION_ID]: {
					id: CONVERSATION_ID,
					messages: [],
					createdAt: 1,
					updatedAt: 1,
				},
			},
			streams: {},
			activeConversationId: CONVERSATION_ID,
		});
	});

	it('shows the skeleton while its own chat loads', () => {
		useAIAssistantStore.setState({ loadingThreadIds: [CONVERSATION_ID] });

		expect(renderView('panel').getByTestId('skeleton')).toBeInTheDocument();
	});

	it('skips the skeleton while only another chat loads', () => {
		useAIAssistantStore.setState({ loadingThreadIds: ['another-thread'] });

		renderView('panel');

		expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
	});
});

describe('ConversationView — reply start time', () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it('carries on from when the reply began when the view is reopened mid-reply', () => {
		jest.spyOn(Date, 'now').mockReturnValue(5000);
		useAIAssistantStore.setState({
			conversations: {
				[CONVERSATION_ID]: {
					id: CONVERSATION_ID,
					messages: [],
					createdAt: 1,
					updatedAt: 1,
				},
			},
			streams: {
				[CONVERSATION_ID]: {
					isStreaming: true,
					streamingContent: '',
					streamingStatus: '',
					streamingEvents: [],
					streamingMessageId: null,
					streamingActions: null,
					pendingApproval: null,
					pendingClarification: null,
					startedAt: 1000,
				},
			},
			activeConversationId: CONVERSATION_ID,
			loadingThreadIds: [],
		});

		const { getByTestId } = renderView('panel');

		expect(getByTestId('chat-input')).toHaveAttribute(
			'data-stream-started-at',
			'1000',
		);
	});
});

describe('ConversationView — Snake on the empty state', () => {
	beforeEach(() => {
		useAIAssistantStore.setState({
			conversations: {
				[CONVERSATION_ID]: {
					id: CONVERSATION_ID,
					messages: [],
					createdAt: 1,
					updatedAt: 1,
				},
			},
			streams: {},
			activeConversationId: CONVERSATION_ID,
			loadingThreadIds: [],
		});
	});

	it('disables the input while Snake runs', () => {
		const { getByTestId } = renderView('page');

		fireEvent.click(getByTestId('start-snake'));

		expect(getByTestId('chat-input')).toHaveAttribute('data-disabled', 'true');
		expect(getByTestId('chat-input')).toHaveAttribute(
			'data-placeholder',
			'Playing Snake · Esc to quit',
		);
	});

	it('gives the input back, focused, once the game ends', () => {
		const { getByTestId } = renderView('page');
		fireEvent.click(getByTestId('start-snake'));

		fireEvent.click(getByTestId('end-snake'));

		expect(getByTestId('chat-input')).toHaveAttribute('data-disabled', 'false');
		expect(getByTestId('chat-input')).toHaveAttribute('data-placeholder', '');
		expect(getByTestId('chat-input')).toHaveAttribute('data-focus-request', '1');
	});
});
