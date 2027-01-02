import type {
	ContextTargetRefDTO,
	ManualReferenceDTO,
	PageContextDTO,
} from '@signozhq/noz-client';
import {
	panelNode,
	TIME,
} from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { setAIBackendUrl } from 'api/AIAPIInstance';
import {
	clearAssistantRoot,
	registerAssistantContext,
	setAssistantRoot,
} from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { useAIAssistantStore } from 'container/AIAssistant/store/useAIAssistantStore';
import type { SendMessageOptions } from 'container/AIAssistant/types';
import { VariantContext } from 'container/AIAssistant/VariantContext';
import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { serveDashboards } from '../../components/ChatInput/__tests__/__fixtures__/dashboardsList';
import ConversationView from '../ConversationView';

const NOZ_URL = 'http://noz.test';
const CHIP_ID = 'recent-errors';
const CHIP_TEXT = 'Show me recent errors';

const DASHBOARD_ROOT: ContextTargetRefDTO = {
	kind: 'dashboard',
	resourceId: 'dashboard-123',
	resourceName: 'Checkout dashboard',
};
const DASHBOARD_PAGE: PageContextDTO = {
	surface: 'dashboard.detail',
	root: DASHBOARD_ROOT,
};
const MENTION_NAME = 'Cart dashboard';
const MENTION: ManualReferenceDTO = {
	kind: 'dashboard',
	resourceId: 'd1',
	resourceName: MENTION_NAME,
};

// DotGrid draws Snake on a canvas jsdom can't run; the stub starts and ends a game.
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

const CONVERSATION_ID = 'conv-1';
const EMPTY_CONVERSATIONS = {
	[CONVERSATION_ID]: {
		id: CONVERSATION_ID,
		messages: [],
		createdAt: 1,
		updatedAt: 1,
	},
};

beforeAll(() => setAIBackendUrl(NOZ_URL));
afterAll(() => setAIBackendUrl(null));

beforeEach(() => {
	server.use(
		rest.get(`${NOZ_URL}/api/v2/assistant/empty-state/chips`, (_req, res, ctx) =>
			res(ctx.json({ chips: [{ id: CHIP_ID, text: CHIP_TEXT }] })),
		),
	);
});

function getComposer(): HTMLTextAreaElement {
	return screen.getByTestId<HTMLTextAreaElement>('ai-chat-input-textarea');
}

function renderView(
	variant: 'panel' | 'page' | 'modal',
	initialRoute = '/dashboard/dashboard-123',
): void {
	render(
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
		sendMessage = jest.fn();
		// As `useAssistantContext` does: the getter for Send, the live root for the pill.
		leaveDashboard = registerAssistantContext('dashboard', () => ({
			root: DASHBOARD_ROOT,
		}));
		setAssistantRoot('dashboard', DASHBOARD_ROOT);
		useAIAssistantStore.setState({
			conversations: EMPTY_CONVERSATIONS,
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

	it('sends the selected dashboard, live panel query and time at the click', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderView('panel');
		const chip = await screen.findByTestId(`empty-state-chip-${CHIP_ID}`);
		const panel = panelNode('p1', {
			query: {
				requestType: 'time_series',
				compositeQuery: {
					queries: [
						{ type: 'builder_query', spec: { name: 'A', signal: 'metrics' } },
					],
				},
			},
		});
		const leavePanel = registerAssistantContext('panel', () => ({
			state: { time: TIME },
			path: [panel],
		}));
		try {
			await user.click(chip);
		} finally {
			leavePanel();
		}

		expect(sendMessage).toHaveBeenCalledTimes(1);
		expect(sendMessage.mock.calls[0][0]).toBe(CHIP_TEXT);
		expect(sendMessage.mock.calls[0][1].context).toStrictEqual({
			page: {
				...DASHBOARD_PAGE,
				state: { time: TIME },
				activePaths: [{ nodes: [panel] }],
			},
		});
	});

	it('replaces dashboard suggestions with general ones when the page is dismissed', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		server.use(
			rest.get(`${NOZ_URL}/api/v2/assistant/empty-state/chips`, (req, res, ctx) =>
				res(
					ctx.json({
						chips: [
							{ id: req.url.searchParams.get('surface'), text: 'Suggested question' },
						],
					}),
				),
			),
		);
		renderView('panel');
		await screen.findByTestId('empty-state-chip-dashboard.detail');
		await user.click(screen.getByTestId('ai-page-pill-remove'));
		await user.click(await screen.findByTestId('empty-state-chip-other'));
		expect(sendMessage.mock.calls[0][1].context).toBeUndefined();
	});

	it('sends no page from the Noz page, which has no surface', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderView('page', '/ai-assistant/conv-1');

		await user.click(await screen.findByTestId(`empty-state-chip-${CHIP_ID}`));

		expect(sendMessage).toHaveBeenCalledTimes(1);
		expect(sendMessage.mock.calls[0][1].context).toBeUndefined();
	});

	it('drops a dismissed page and keeps the mentions', async () => {
		serveDashboards([MENTION_NAME]);
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderView('panel');

		await user.click(screen.getByTestId('ai-page-pill-remove'));
		await user.click(screen.getByTestId('ai-chat-input-add-context'));
		await user.click(
			await screen.findByTestId(
				`ai-context-option-Dashboards-${MENTION.resourceId}`,
			),
		);
		await user.type(getComposer(), 'Why is cart slow?{Enter}');

		expect(sendMessage.mock.calls[0][1].context).toStrictEqual({
			mentions: [MENTION],
		});
	});
});

describe('ConversationView — loading', () => {
	beforeEach(() => {
		useAIAssistantStore.setState({
			conversations: EMPTY_CONVERSATIONS,
			streams: {},
			activeConversationId: CONVERSATION_ID,
		});
	});

	it('shows the skeleton while its own chat loads', () => {
		useAIAssistantStore.setState({ loadingThreadIds: [CONVERSATION_ID] });

		renderView('panel');

		expect(screen.getByTestId('ai-conversation-skeleton')).toBeInTheDocument();
	});

	it('skips the skeleton while only another chat loads', () => {
		useAIAssistantStore.setState({ loadingThreadIds: ['another-thread'] });

		renderView('panel');

		expect(
			screen.queryByTestId('ai-conversation-skeleton'),
		).not.toBeInTheDocument();
	});
});

describe('ConversationView — reply start time', () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it('carries on from when the reply began when the view is reopened mid-reply', () => {
		jest.spyOn(Date, 'now').mockReturnValue(5000);
		useAIAssistantStore.setState({
			conversations: EMPTY_CONVERSATIONS,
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
					isSummarizing: false,
				},
			},
			activeConversationId: CONVERSATION_ID,
			loadingThreadIds: [],
		});

		renderView('panel');

		expect(screen.getByTestId('ai-input-edge-sweep-line')).toHaveStyle({
			animationDelay: '-4000ms',
		});
	});
});

describe('ConversationView — Snake on the empty state', () => {
	beforeEach(() => {
		useAIAssistantStore.setState({
			conversations: EMPTY_CONVERSATIONS,
			streams: {},
			activeConversationId: CONVERSATION_ID,
			loadingThreadIds: [],
		});
	});

	it('disables the input while Snake runs', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderView('page');

		await user.click(screen.getByTestId('start-snake'));

		expect(getComposer()).toBeDisabled();
		expect(getComposer()).toHaveAttribute(
			'placeholder',
			'Playing Snake · Esc to quit',
		);
	});

	it('gives the input back, focused, once the game ends', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderView('page');
		await user.click(screen.getByTestId('start-snake'));

		await user.click(screen.getByTestId('end-snake'));

		expect(getComposer()).toBeEnabled();
		expect(getComposer()).toHaveAttribute('placeholder', 'Ask Noz…');
		expect(getComposer()).toHaveFocus();
	});
});
