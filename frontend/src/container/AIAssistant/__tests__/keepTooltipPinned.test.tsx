import { CmdKPalette } from 'components/cmdKPalette/cmdKPalette';
import HeaderRightSection from 'components/HeaderRightSection/HeaderRightSection';
import BottomStrip from 'container/BottomStrip';
import { useIsAIAssistantEnabled } from 'hooks/useIsAIAssistantEnabled';
import { renderPinnablePlot } from 'lib/uPlotV2/plugins/TooltipPlugin/__tests__/pinnablePlot';
import { TOOLTIP_PIN_EXEMPT_PROPS } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import { CmdKProvider } from 'providers/cmdKProvider';
import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import AIAssistantModal from '../AIAssistantModal';
import AIAssistantPanel from '../AIAssistantPanel';
import ChatInput from '../components/ChatInput/ChatInput';
import { useAIAssistantOpenConversationsStore } from '../store/useAIAssistantOpenConversationsStore';
import {
	type AIAssistantStore,
	useAIAssistantStore,
} from '../store/useAIAssistantStore';

jest.mock('hooks/useIsAIAssistantEnabled');
jest.mock('lib/uPlotLib/plugins/onClickPlugin', () => ({
	getFocusedSeriesAtPosition: jest.fn(() => null),
}));
jest.mock('../ConversationView', () => ({
	__esModule: true,
	default: (): JSX.Element => <div />,
}));

type User = ReturnType<typeof userEvent.setup>;

const TOOLTIP = 'tooltip-plugin-container';

const initialStoreState = useAIAssistantStore.getState();

function runTimers(): void {
	act(() => jest.runOnlyPendingTimers());
}

/** Renders the UI beside a chart with a pinned tooltip, then runs the action on it. */
async function actWhilePinned(
	ui: JSX.Element,
	action: (user: User) => Promise<void>,
): Promise<void> {
	const user = userEvent.setup({
		...NO_DELAY_USER_EVENT,
		advanceTimers: (ms) => jest.advanceTimersByTime(ms),
	});
	const { pin } = renderPinnablePlot();
	render(ui);
	pin();
	runTimers();
	expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'true');

	await action(user);
	runTimers();
}

describe('A pinned chart tooltip and the assistant', () => {
	beforeEach(() => {
		jest.useFakeTimers();
		jest.mocked(useIsAIAssistantEnabled).mockReturnValue(true);
		const loadThread = jest.fn() as jest.MockedFunction<
			AIAssistantStore['loadThread']
		>;
		loadThread.mockResolvedValue();
		useAIAssistantOpenConversationsStore.setState({ threadIds: ['t1'] });
		useAIAssistantStore.setState({
			loadThread,
			conversations: {
				c1: { id: 'c1', threadId: 't1', messages: [], createdAt: 0 },
			},
			activeConversationId: 'c1',
		});
	});

	afterEach(() => {
		jest.useRealTimers();
		useAIAssistantStore.setState(initialStoreState, true);
		useAIAssistantOpenConversationsStore.setState({ threadIds: [] });
	});

	it('unpins on a click elsewhere', async () => {
		await actWhilePinned(<div data-testid="elsewhere" />, (user) =>
			user.click(screen.getByTestId('elsewhere')),
		);

		expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'false');
	});

	it('stays pinned when Ask Noz in the strip opens the panel', async () => {
		await actWhilePinned(<BottomStrip />, (user) =>
			user.click(screen.getByTestId('bottom-strip-ask-noz-button')),
		);

		expect(useAIAssistantStore.getState().isDrawerOpen).toBe(true);
		expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'true');
	});

	it('stays pinned when a chat tab in the strip opens the panel', async () => {
		await actWhilePinned(<BottomStrip />, (user) =>
			user.click(screen.getByTestId('bottom-strip-noz-chats-t1-open')),
		);

		expect(useAIAssistantStore.getState().isDrawerOpen).toBe(true);
		expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'true');
	});

	it('stays pinned when the user closes a chat tab in the strip', async () => {
		await actWhilePinned(<BottomStrip />, (user) =>
			user.click(screen.getByTestId('bottom-strip-noz-chats-t1-close')),
		);

		expect(
			useAIAssistantOpenConversationsStore.getState().threadIds,
		).toStrictEqual([]);
		expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'true');
	});

	it('stays pinned when Noz in the header opens the panel', async () => {
		await actWhilePinned(
			<HeaderRightSection
				enableAnnouncements={false}
				enableShare={false}
				enableFeedback={false}
			/>,
			(user) => user.click(screen.getByTestId('header-noz-button')),
		);

		expect(useAIAssistantStore.getState().isDrawerOpen).toBe(true);
		expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'true');
	});

	it('stays pinned while the user searches the recent conversations', async () => {
		await actWhilePinned(<BottomStrip />, async (user) => {
			await user.click(screen.getByTestId('noz-history-trigger'));
			await user.type(screen.getByTestId('noz-history-search'), 'p');
		});

		expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'true');
	});

	it('stays pinned while the user drags the panel by its header', async () => {
		useAIAssistantStore.setState({ isDrawerOpen: true });

		await actWhilePinned(<AIAssistantPanel />, (user) =>
			user.pointer([
				{
					keys: '[MouseLeft>]',
					target: screen.getByTestId('ai-assistant-panel-header'),
				},
				{ coords: { x: 40, y: 40, clientX: 40, clientY: 40 } },
				{ keys: '[/MouseLeft]' },
			]),
		);

		expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'true');
	});

	it('stays pinned when the user minimizes the panel', async () => {
		useAIAssistantStore.setState({ isDrawerOpen: true });

		await actWhilePinned(<AIAssistantPanel />, (user) =>
			user.click(screen.getByTestId('ai-assistant-panel-minimize')),
		);

		expect(useAIAssistantStore.getState().isDrawerOpen).toBe(false);
		expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'true');
	});

	it('stays pinned when the user minimizes the modal to the panel', async () => {
		useAIAssistantStore.setState({ isModalOpen: true });

		await actWhilePinned(<AIAssistantModal />, (user) =>
			user.click(screen.getByTestId('ai-assistant-modal-minimize')),
		);

		expect(useAIAssistantStore.getState().isDrawerOpen).toBe(true);
		expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'true');
	});

	it('stays pinned when a click on the backdrop closes the modal', async () => {
		useAIAssistantStore.setState({ isModalOpen: true });

		await actWhilePinned(<AIAssistantModal />, (user) =>
			user.click(screen.getByTestId('ai-assistant-modal')),
		);

		expect(useAIAssistantStore.getState().isModalOpen).toBe(false);
		expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'true');
	});

	it('stays pinned while the user searches the context picker', async () => {
		await actWhilePinned(
			<div {...TOOLTIP_PIN_EXEMPT_PROPS}>
				<ChatInput onSend={jest.fn()} />
			</div>,
			async (user) => {
				await user.click(screen.getByTestId('ai-chat-input-add-context'));
				await user.type(screen.getByTestId('ai-context-search'), 'p');
			},
		);

		expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'true');
	});

	it('stays pinned while the user searches the command palette', async () => {
		await actWhilePinned(
			<CmdKProvider>
				<CmdKPalette userRole="ADMIN" />
			</CmdKProvider>,
			async (user) => {
				await user.keyboard('{Meta>}k{/Meta}');
				await user.type(screen.getByTestId('cmdk-palette-search'), 'p');
			},
		);

		expect(screen.getByTestId(TOOLTIP)).toHaveAttribute('data-pinned', 'true');
	});
});
