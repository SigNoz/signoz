import { act, fireEvent, render } from '@testing-library/react';
import { MessageContext } from 'api/ai-assistant/chat';
import { useAIAssistantStore } from 'container/AIAssistant/store/useAIAssistantStore';
import { VariantContext } from 'container/AIAssistant/VariantContext';
import { navigate } from 'lib/router/navigation';
import { TestRouter } from 'tests/router';
import { screen } from 'tests/test-utils';

const CHIP_ID = 'recent-errors';
const CHIP_TEXT = 'Show me recent errors';

// Auto-derived page context that a normal (typed) send would attach. The chip
// send must forward the exact same array.
const mockAutoContexts: MessageContext[] = [
	{
		source: 'auto',
		type: 'dashboard',
		resourceId: 'dashboard-123',
		resourceName: 'Checkout dashboard',
	},
];

jest.mock('api/common/logEvent', () => ({
	__esModule: true,
	default: jest.fn(),
}));

jest.mock('container/AIAssistant/getAutoContexts', () => ({
	getAutoContexts: jest.fn(() => mockAutoContexts),
}));

jest.mock('container/AIAssistant/hooks/useAIAssistantAnalyticsContext', () => ({
	normalizePage: (page: string): string => page,
	useAIAssistantAnalyticsContext: (): unknown => ({ threadId: 'thread-1' }),
}));

// ChatInput is heavy and irrelevant here — the chip path lives entirely in the
// empty state. Provide a lightweight stub plus the `autoContextKey` named export
// ConversationView imports for its dismissed-context filter.
jest.mock('container/AIAssistant/components/ChatInput', () => ({
	__esModule: true,
	default: ({
		streamStartedAt,
		disabled,
		placeholder,
		focusRequest,
	}: {
		streamStartedAt?: number | null;
		disabled?: boolean;
		placeholder?: string;
		focusRequest?: number;
	}): JSX.Element => (
		<div
			data-testid="chat-input"
			data-stream-started-at={streamStartedAt ?? ''}
			data-disabled={String(Boolean(disabled))}
			data-placeholder={placeholder ?? ''}
			data-focus-request={focusRequest ?? 0}
		/>
	),
	autoContextKey: (): string => '',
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

function renderView(variant: 'panel' | 'page' | 'modal'): {
	getByTestId: (id: string) => HTMLElement;
	unmount: () => void;
} {
	return render(
		<TestRouter initialRoute="/dashboard/dashboard-123">
			<VariantContext.Provider value={variant}>
				<ConversationView conversationId={CONVERSATION_ID} />
			</VariantContext.Provider>
		</TestRouter>,
	);
}

describe('ConversationView — empty-state chip context', () => {
	let sendMessage: jest.Mock;

	beforeEach(() => {
		jest.clearAllMocks();
		sendMessage = jest.fn();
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
		} as unknown as Partial<ReturnType<typeof useAIAssistantStore.getState>>);
	});

	it('forwards the page auto-contexts when a chip is clicked (embedded variant)', () => {
		const { getByTestId } = renderView('panel');

		fireEvent.click(getByTestId(`empty-state-chip-${CHIP_ID}`));

		// The chip send must carry the same auto-contexts a typed message would.
		expect(sendMessage).toHaveBeenCalledTimes(1);
		expect(sendMessage).toHaveBeenCalledWith(
			CHIP_TEXT,
			undefined,
			mockAutoContexts,
		);
	});

	it('sends undefined contexts on the standalone page (no page context to attach)', () => {
		const { getByTestId } = renderView('page');

		fireEvent.click(getByTestId(`empty-state-chip-${CHIP_ID}`));

		expect(sendMessage).toHaveBeenCalledTimes(1);
		expect(sendMessage).toHaveBeenCalledWith(CHIP_TEXT, undefined, undefined);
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

describe('ConversationView — live replies', () => {
	// Virtuoso is mocked to render nothing, like a reply below the fold.
	it.each([
		[
			'the chat is closed',
			(view: ReturnType<typeof renderView>) => view.unmount(),
		],
		['the page changes', () => navigate('/logs/logs-explorer')],
	])('expire when %s before their chips mount', (_, leave) => {
		useAIAssistantStore.setState({
			conversations: {
				[CONVERSATION_ID]: {
					id: CONVERSATION_ID,
					messages: [
						{ id: 'reply', role: 'assistant', content: 'Done', createdAt: 1 },
					],
					createdAt: 1,
					updatedAt: 1,
				},
			},
			streams: {},
			loadingThreadIds: [],
		});
		const view = renderView('panel');
		act(() => useAIAssistantStore.setState({ liveReplyIds: ['reply'] }));
		expect(useAIAssistantStore.getState().liveReplyIds).toStrictEqual(['reply']);

		act(() => leave(view));

		expect(useAIAssistantStore.getState().liveReplyIds).toStrictEqual([]);
	});
});
