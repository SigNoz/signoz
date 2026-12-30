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
	QUESTIONS,
} from '../__story_mockdata__/aiAssistant';
import { openModalInterruptMenu } from '../__story_mockdata__/aiAssistantInterruptMenu.play';
import {
	expandActivity,
	expandSingleStep,
	openApprovalDiff,
	openClarificationSelect,
	openContextPicker,
	openLiveSteps,
	openModal,
	openNegativeFeedback,
	pickContexts,
	scrollToTop,
	typeDraft,
} from '../__story_mockdata__/aiAssistantModal.play';

function EmptyPage(): JSX.Element {
	return <div />;
}

const pageStory = storyMocks(aiAssistantMocks, {
	route: ROUTES.HOME,
	layout: 'app',
});

/**
 * Noz in the modal ⌘J opens over any page: the thread, composer and cards of the
 * Noz page. The header opens the full page and minimizes to the panel.
 *
 * Route: every page inside the app shell; these stories use `/home`.
 */
const meta = {
	title: 'Pages/Noz/Modal',
	tags: ['play'],
	component: EmptyPage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<AIAssistantArgs>;

export default meta;

type Story = StoryObj<AIAssistantArgs>;

export const Default: Story = {
	play: openModal,
};

export const NewConversation: Story = {
	args: { conversation: false, history: 0, archived: 0 },
	play: openModal,
};

export const QuestionBlocks: Story = {
	args: { contents: QUESTIONS },
	play: openModal,
};

export const ActionBlocks: Story = {
	args: { contents: COMMITMENTS },
	play: openModal,
};

export const AnsweredBlocks: Story = {
	args: { contents: INTERACTIVE, answered: true },
	play: openModal,
};

export const Thinking: Story = {
	args: { agent: 'thinking', contents: BRIEF },
	play: openModal,
};

export const Streaming: Story = {
	args: { agent: 'streaming', contents: BRIEF },
	play: openModal,
};

export const StreamingSteps: Story = {
	args: { agent: 'streaming', contents: BRIEF },
	play: openLiveSteps,
};

/** A queued question and a received correction above the draft in the modal. */
export const DraftWhileStreaming: Story = {
	args: {
		agent: 'streaming',
		contents: BRIEF,
		followUps: ['accepted', 'queued'],
	},
	play: typeDraft,
};

/** The interrupt menu open over the modal while Noz replies. */
export const InterruptMenu: Story = {
	args: { agent: 'streaming', contents: BRIEF },
	play: openModalInterruptMenu,
};

/** A long thread's earlier messages being summarized before the reply starts, in place of Thinking… */
export const Summarizing: Story = {
	args: { agent: 'summarizing', contents: BRIEF },
	play: openModal,
};

/** Earlier messages being summarized mid-answer, below the text and steps so far. */
export const SummarizingMidReply: Story = {
	args: { agent: 'summarizing-mid-reply', contents: BRIEF },
	play: openModal,
};

export const ScrolledUp: Story = {
	args: { agent: 'streaming' },
	play: scrollToTop,
};

export const AwaitingApproval: Story = {
	args: { agent: 'awaiting-approval', contents: BRIEF },
	play: openModal,
};

export const AwaitingDeleteApproval: Story = {
	args: { agent: 'awaiting-approval', approval: 'delete', contents: BRIEF },
	play: openModal,
};

export const AwaitingClarification: Story = {
	args: { agent: 'awaiting-clarification', contents: BRIEF },
	play: openModal,
};

export const ClarificationSelectOpen: Story = {
	args: { agent: 'awaiting-clarification', contents: BRIEF },
	play: openClarificationSelect,
};

export const LoadingThread: Story = {
	args: { dataState: 'loading' },
	play: openModal,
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

export const SentContexts: Story = {
	args: { contents: ['contexts'] },
	play: openModal,
};

export const Tooltips: Story = {
	args: { tooltipsOpen: true },
	parameters: { msw: { handlers: longActionTooltipHandlers } },
	play: openModal,
};

export const TooltipsInApprovalDiff: Story = {
	args: { tooltipsOpen: true, agent: 'awaiting-approval', contents: BRIEF },
	play: openApprovalDiff,
};
