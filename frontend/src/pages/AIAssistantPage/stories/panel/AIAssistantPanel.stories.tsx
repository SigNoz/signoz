import type { Meta, StoryObj } from '@storybook/react-vite';
import ROUTES from 'constants/routes';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	type AIAssistantArgs,
	aiAssistantMocks,
	longActionTooltipHandlers,
} from '../AIAssistantPage.stories.mocks';
import {
	BRIEF,
	COMMITMENTS,
	INTERACTIVE,
	PAGE_DASHBOARD,
	QUESTIONS,
} from '../__story_mockdata__/aiAssistant';
import { openPanelInterruptMenu } from '../__story_mockdata__/aiAssistantInterruptMenu.play';
import {
	dismissPage,
	expandActivity,
	expandSingleStep,
	openApprovalDiff,
	openClarificationSelect,
	openContextPicker,
	openLiveSteps,
	openNegativeFeedback,
	openPanel,
	pickContexts,
	pickContextsBesidePage,
	pickToMentionLimit,
	reopenDraft,
	scrollToTop,
	showPagePill,
	typeDraft,
} from '../__story_mockdata__/aiAssistantPanel.play';
import DashboardStandIn from './DashboardStandIn';

function EmptyPage(): JSX.Element {
	return <div />;
}

const pageStory = storyMocks(aiAssistantMocks, {
	route: ROUTES.HOME,
	layout: 'app',
});

/**
 * Noz in the floating panel the bottom strip's Ask Noz opens beside any page: the
 * thread, composer and cards of the Noz page at panel width.
 *
 * Route: every page inside the app shell; these stories use `/home`, which has no
 * page pill, unless they show one.
 */
const meta = {
	title: 'Pages/Noz/Panel',
	tags: ['play'],
	component: EmptyPage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<AIAssistantArgs>;

export default meta;

type Story = StoryObj<AIAssistantArgs>;

export const Default: Story = {
	play: openPanel,
};

export const NewConversation: Story = {
	args: { conversation: false, history: 0, archived: 0 },
	play: openPanel,
};

export const QuestionBlocks: Story = {
	args: { contents: QUESTIONS },
	play: openPanel,
};

export const ActionBlocks: Story = {
	args: { contents: COMMITMENTS },
	play: openPanel,
};

export const AnsweredBlocks: Story = {
	args: { contents: INTERACTIVE, answered: true },
	play: openPanel,
};

export const Thinking: Story = {
	args: { agent: 'thinking', contents: BRIEF },
	play: openPanel,
};

export const Streaming: Story = {
	args: { agent: 'streaming', contents: BRIEF },
	play: openPanel,
};

export const StreamingSteps: Story = {
	args: { agent: 'streaming', contents: BRIEF },
	play: openLiveSteps,
};

/** A queued question and a received correction above the draft in the panel. */
export const DraftWhileStreaming: Story = {
	args: {
		agent: 'streaming',
		contents: BRIEF,
		followUps: ['accepted', 'queued'],
	},
	play: typeDraft,
};

/** Six messages waiting in the panel: the newest three stacked, and a badge counting the rest. */
export const LongQueue: Story = {
	args: {
		agent: 'streaming',
		contents: BRIEF,
		followUps: ['queued'],
		queueLength: 6,
	},
	play: openPanel,
};

/** The Services page adds context automatically. The draft can still steer Noz. */
export const InterruptMenu: Story = {
	parameters: { signoz: { route: ROUTES.APPLICATION, layout: 'app' } },
	args: { agent: 'streaming', contents: BRIEF },
	play: openPanelInterruptMenu,
};

/** An unsent message and its picked resources, back after the panel was minimized and reopened from the strip. */
export const RestoredDraft: Story = {
	play: reopenDraft,
};

/** A long thread's earlier messages being summarized before the reply starts, in place of Thinking… */
export const Summarizing: Story = {
	args: { agent: 'summarizing', contents: BRIEF },
	play: openPanel,
};

/** Earlier messages being summarized mid-answer, below the text and steps so far. */
export const SummarizingMidReply: Story = {
	args: { agent: 'summarizing-mid-reply', contents: BRIEF },
	play: openPanel,
};

export const ScrolledUp: Story = {
	args: { agent: 'streaming' },
	play: scrollToTop,
};

export const AwaitingApproval: Story = {
	args: { agent: 'awaiting-approval', contents: BRIEF },
	play: openPanel,
};

export const AwaitingDeleteApproval: Story = {
	args: { agent: 'awaiting-approval', approval: 'delete', contents: BRIEF },
	play: openPanel,
};

export const AwaitingClarification: Story = {
	args: { agent: 'awaiting-clarification', contents: BRIEF },
	play: openPanel,
};

export const ClarificationSelectOpen: Story = {
	args: { agent: 'awaiting-clarification', contents: BRIEF },
	play: openClarificationSelect,
};

export const LoadingThread: Story = {
	args: { dataState: 'loading' },
	play: openPanel,
};

export const ActivityExpanded: Story = {
	play: expandActivity,
};

export const SingleStep: Story = {
	args: { contents: ['one-step'] },
	play: expandSingleStep,
};

export const ApprovalDiff: Story = {
	args: { agent: 'awaiting-approval', contents: BRIEF },
	play: openApprovalDiff,
};

export const NegativeFeedback: Story = {
	play: openNegativeFeedback,
};

export const AddContext: Story = {
	play: openContextPicker,
};

export const PickedContexts: Story = {
	play: pickContexts,
};

/** Eight dashboards picked, the most one message carries; the rest are off, with a tooltip saying so. */
export const MentionLimit: Story = {
	play: pickToMentionLimit,
};

/** On a list page, the page pill reads Current page. */
export const ListPage: Story = {
	parameters: { signoz: { route: ROUTES.ALL_DASHBOARD } },
	play: showPagePill,
};

/** On a dashboard, the page pill carries the dashboard's name. */
export const ResourcePage: Story = {
	parameters: {
		signoz: {
			route: ROUTES.DASHBOARD.replace(':dashboardId', PAGE_DASHBOARD.resourceId),
		},
	},
	render: () => <DashboardStandIn />,
	play: showPagePill,
};

/** The page pill first, then the @-picked resources beside it. */
export const PickedContextsBesidePage: Story = {
	...ResourcePage,
	play: pickContextsBesidePage,
};

/** The page pill removed, so the next message goes without the page. */
export const DismissedPage: Story = {
	parameters: { signoz: { route: ROUTES.ALL_DASHBOARD } },
	play: dismissPage,
};

export const SentContexts: Story = {
	args: { contents: ['contexts'] },
	play: openPanel,
};

export const Tooltips: Story = {
	args: { tooltipsOpen: true },
	parameters: { msw: { handlers: longActionTooltipHandlers } },
	play: openPanel,
};

export const TooltipsInApprovalDiff: Story = {
	args: { tooltipsOpen: true, agent: 'awaiting-approval', contents: BRIEF },
	play: openApprovalDiff,
};
