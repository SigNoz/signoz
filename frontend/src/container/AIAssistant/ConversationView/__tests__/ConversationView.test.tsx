import type { ManualReferenceDTO, PageContextDTO } from '@signozhq/noz-client';
import { registerAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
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

const CHIP_ID = 'recent-errors';
const CHIP_TEXT = 'Show me recent errors';
const DASHBOARD_PAGE: PageContextDTO = {
	surface: 'dashboard.detail',
	root: {
		kind: 'dashboard',
		resourceId: 'dashboard-123',
		resourceName: 'Checkout dashboard',
	},
};
const MENTION: ManualReferenceDTO = {
	kind: 'service',
	resourceId: 'cart',
	resourceName: 'cart',
};

jest.mock('api/common/logEvent', () => ({
	__esModule: true,
	default: jest.fn(),
}));

jest.mock('container/AIAssistant/hooks/useAIAssistantAnalyticsContext', () => ({
	normalizePage: (page: string): string => page,
	useAIAssistantAnalyticsContext: (): unknown => ({ threadId: 'thread-1' }),
}));

// ChatInput is heavy; the stub sends one mention and dismisses the page on demand.
jest.mock('container/AIAssistant/components/ChatInput', () => ({
	__esModule: true,
	default: ({
		streamStartedAt,
		disabled,
		placeholder,
		focusRequest,
		onSend,
		onDismissPage,
	}: {
		streamStartedAt?: number | null;
		disabled?: boolean;
		placeholder?: string;
		focusRequest?: number;
		onSend: (
			text: string,
			attachments: undefined,
			mentions: ManualReferenceDTO[],
		) => void;
		onDismissPage?: () => void;
	}): JSX.Element => (
		<div
			data-testid="chat-input"
			data-stream-started-at={streamStartedAt ?? ''}
			data-disabled={String(Boolean(disabled))}
			data-placeholder={placeholder ?? ''}
			data-focus-request={focusRequest ?? 0}
		>
			<button
				type="button"
				data-testid="send-with-mention"
				aria-label="Send with a mention"
				onClick={(): void =>
					onSend('Why is cart slow?', undefined, [
						{ kind: 'service', resourceId: 'cart', resourceName: 'cart' },
					])
				}
			/>
			<button
				type="button"
				data-testid="dismiss-page"
				aria-label="Dismiss the page"
				onClick={(): void => onDismissPage?.()}
			/>
		</div>
	),
}));

jest.mock('container/AIAssistant/components/ConversationSkeleton', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="skeleton" />,
}));

// VirtualizedMessages renders the real empty-state chips; stub only its
// never-rendered-in-empty-state children and the virtual list.
jest.mock('components/Noz/Noz', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="noz" />,
}));

jest.mock('components/DotGrid/DotGrid', () => ({
	__esModule: true,
	default: ({
		onGameChange,
	}: {
		onGameChange?: (isPlaying: boolean) => void;
	}): JSX.Element => (
		<>
			<button
				type="button"
				aria-label="Start Snake"
				data-testid="start-snake"
				onClick={(): void => onGameChange?.(true)}
			/>
			<button
				type="button"
				aria-label="End Snake"
				data-testid="end-snake"
				onClick={(): void => onGameChange?.(false)}
			/>
		</>
	),
}));

jest.mock('container/AIAssistant/components/MessageBubble', () => ({
	__esModule: true,
	default: (): null => null,
}));

jest.mock('container/AIAssistant/components/StreamingMessage', () => ({
	__esModule: true,
	default: (): null => null,
}));

jest.mock('react-virtuoso', () => ({
	__esModule: true,
	Virtuoso: (): null => null,
}));

jest.mock(
	'container/AIAssistant/components/VirtualizedMessages/useEmptyStateChips',
	() => ({
		useEmptyStateChips: (): { chips: { id: string; text: string }[] } => ({
			chips: [{ id: CHIP_ID, text: CHIP_TEXT }],
		}),
	}),
);

// eslint-disable-next-line import/first
import ConversationView from '../ConversationView';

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
		leaveDashboard = registerAssistantContext('dashboard', () => ({
			root: DASHBOARD_PAGE.root ?? undefined,
		}));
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
