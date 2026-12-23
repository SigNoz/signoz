/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import {
	showsRunningThread,
	showsThread,
} from '../AIAssistantPage.stories.mocks';
import { editFollowUp, typeDraft } from './aiAssistant.play';
import { openInterruptMenu } from './aiAssistantInterruptMenu.play';

type Play = typeof typeDraft;
const untilLoaded = { timeout: 15_000 };
const EDIT_SUFFIX = ' and last week';

/** Queues the draft; a full queue keeps it in the composer and says how to free space. */
export const queueWhenFull: Play = async (context) => {
	await openInterruptMenu(context);
	if (!showsRunningThread(context.args)) {
		return;
	}
	const draft = screen.getByTestId<HTMLTextAreaElement>(
		'ai-chat-input-textarea',
	);
	const text = draft.value;
	await userEvent.click(screen.getByTestId('ai-chat-input-queue'));

	if (context.args.inputWrites === 'queue-full') {
		await expect(
			await screen.findByTestId('ai-input-error', undefined, untilLoaded),
		).toHaveTextContent('The queue is full');
		await expect(draft).toHaveValue(text);
		return;
	}
	await waitFor(() => expect(draft).toHaveValue(''), untilLoaded);
	await expect(screen.queryByTestId('ai-input-error')).not.toBeInTheDocument();
};

/** Saves an edit to the queued question; a conflict keeps the editor open beside the saved text. */
export const saveConflictingEdit: Play = async (context) => {
	await editFollowUp(context);
	const { args, canvasElement } = context;
	if (!showsThread(args) || !args.followUps.includes('queued')) {
		return;
	}
	const canvas = within(canvasElement);
	const editor = canvas.getByTestId<HTMLTextAreaElement>(
		'ai-input-editor-queued-field',
	);
	const edited = `${editor.value}${EDIT_SUFFIX}`;
	await userEvent.type(editor, EDIT_SUFFIX);
	await userEvent.click(canvas.getByTestId('ai-input-save-queued'));

	if (args.inputWrites === 'conflict') {
		await expect(
			await canvas.findByTestId('ai-input-error', undefined, untilLoaded),
		).toHaveTextContent('The conversation changed');
		await expect(editor).toHaveValue(edited);
		await expect(canvas.getByText(/^Latest saved message/)).toBeVisible();
		return;
	}
	await waitFor(
		() =>
			expect(
				canvas.queryByTestId('ai-input-editor-queued-field'),
			).not.toBeInTheDocument(),
		untilLoaded,
	);
};
