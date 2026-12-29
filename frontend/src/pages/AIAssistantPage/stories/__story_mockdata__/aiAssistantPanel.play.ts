/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { openAIAssistant } from 'container/AIAssistant/store/useAIAssistantStore';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import {
	type AIAssistantArgs,
	composerFree,
} from '../AIAssistantPage.stories.mocks';
import { DRAFT, THREAD_ID } from './aiAssistant';
import * as page from './aiAssistant.play';

interface PlayContext {
	canvasElement: HTMLElement;
	args: AIAssistantArgs;
}

type Play = (context: PlayContext) => Promise<void>;

const untilLoaded = { timeout: 15_000 };

const panel = async (): Promise<HTMLElement> => {
	const close = await screen.findByTestId(
		'ai-assistant-panel-close',
		undefined,
		untilLoaded,
	);
	const root = close.closest<HTMLElement>('.floating-panel');
	if (!root) {
		throw new Error('The close button is outside the floating panel');
	}
	return root;
};

/** Ask Noz starts a new chat; this opens the panel on the thread the story seeded. */
export const openPanel = async (): Promise<void> => {
	openAIAssistant();
	await panel();
};

const inPanel =
	(play: Play): Play =>
	async (context) => {
		await openPanel();
		await play({ ...context, canvasElement: await panel() });
	};

export const expandActivity = inPanel(page.expandActivity);
export const openApprovalDiff = inPanel(page.openApprovalDiff);
export const openNegativeFeedback = inPanel(page.openNegativeFeedback);
export const openContextPicker = inPanel(page.openContextPicker);
export const pickContexts = inPanel(page.pickContexts);
export const expandSingleStep = inPanel(page.expandSingleStep);
export const openLiveSteps = inPanel(page.openLiveSteps);
export const scrollToTop = inPanel(page.scrollToTop);
export const typeDraft = inPanel(page.typeDraft);
export const openClarificationSelect = inPanel(page.openClarificationSelect);
export const pickToMentionLimit = inPanel(page.pickToMentionLimit);
export const dismissPage = inPanel(page.dismissPage);
export const showPagePill = inPanel(page.showPagePill);
export const pickContextsBesidePage = inPanel(page.pickContextsBesidePage);

/** Leaves a message and its picks unsent, minimizes the panel, and reopens the chat from the strip. */
export const reopenDraft = inPanel(async (context): Promise<void> => {
	if (!composerFree(context.args)) {
		return;
	}

	await page.pickContexts(context);
	await page.typeDraft(context);
	await userEvent.click(screen.getByTestId('ai-assistant-panel-minimize'));
	await waitFor(() =>
		expect(screen.queryByTestId('ai-chat-input-textarea')).toBeNull(),
	);

	// A new chat has no tab until it is sent, and Ask Noz returns to it.
	await userEvent.click(
		await screen.findByTestId(
			context.args.conversation
				? `bottom-strip-noz-chats-${THREAD_ID}-open`
				: 'bottom-strip-ask-noz-button',
		),
	);
	const reopened = within(await panel());
	await expect(
		await reopened.findByTestId('ai-chat-input-textarea'),
	).toHaveValue(DRAFT);
	await expect(reopened.getAllByTestId('ai-context-pill-remove')).toHaveLength(
		2,
	);
});
