/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import {
	queuedMessages,
	showsRunningThread,
} from '../AIAssistantPage.stories.mocks';
import { DRAFT } from './aiAssistant';
import { editFollowUp, typeDraft } from './aiAssistant.play';
import { openInterruptMenu } from './aiAssistantInterruptMenu.play';
import { queueReply } from './aiAssistantQueue';

type Play = typeof typeDraft;
const untilLoaded = { timeout: 15_000 };
const EDIT_SUFFIX = ' and last week';
const NEXT_QUESTION = 'What broke at 14:00?';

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

/** Saves an edit to the queued question; a conflict keeps the edit in the composer. */
export const saveConflictingEdit: Play = async (context) => {
	await editFollowUp(context);
	const { args, canvasElement } = context;
	if (!queuedMessages(args).length) {
		return;
	}
	const canvas = within(canvasElement);
	const editor = canvas.getByTestId<HTMLTextAreaElement>(
		'ai-chat-input-textarea',
	);
	const edited = `${editor.value}${EDIT_SUFFIX}`;
	await userEvent.type(editor, EDIT_SUFFIX);
	await userEvent.click(canvas.getByTestId('ai-chat-input-save-edit'));

	if (args.inputWrites === 'conflict') {
		await expect(
			await canvas.findByTestId('ai-input-error', undefined, untilLoaded),
		).toHaveTextContent('The conversation changed');
		await expect(editor).toHaveValue(edited);
		await expect(canvas.getByTestId('ai-chat-input-save-edit')).toBeVisible();
		return;
	}
	await waitFor(
		() =>
			expect(
				canvas.queryByTestId('ai-chat-input-save-edit'),
			).not.toBeInTheDocument(),
		untilLoaded,
	);
};

/** Opens the stack from the keyboard: `userEvent.hover` cannot trigger the CSS `:hover` it opens on. */
export const openQueue: Play = async ({ args }) => {
	const messages = queuedMessages(args);
	if (!messages.length) {
		return;
	}
	const oldest = await screen.findByTestId(
		'ai-input-edit-queued',
		undefined,
		untilLoaded,
	);
	oldest.focus();
	const queue = within(screen.getByTestId('ai-thread-inputs'));
	await waitFor(async () => {
		for (const message of messages) {
			await expect(queue.getByText(message)).toBeVisible();
		}
	}, untilLoaded);
};

/** Queues the draft, interrupts the reply, then sends one more message and watches them all run in order. */
export const runQueue: Play = async (context) => {
	await typeDraft(context);
	const { args } = context;
	if (!showsRunningThread(args)) {
		return;
	}
	const waiting = [...queuedMessages(args)];
	const draft = screen.getByTestId('ai-chat-input-textarea');
	await userEvent.type(draft, '{Enter}');
	if (args.inputWrites === 'queue-full') {
		await screen.findByTestId('ai-input-error', undefined, untilLoaded);
	} else {
		await waitFor(() => expect(draft).toHaveValue(''), untilLoaded);
		waiting.push(DRAFT);
	}

	await userEvent.click(screen.getByTestId('ai-chat-input-stop'));
	await userEvent.click(
		await screen.findByTestId('ai-chat-input-interrupt', undefined, untilLoaded),
	);

	if (!waiting.length) {
		return;
	}
	const thread = within(screen.getByTestId('ai-conversation-view'));
	const queued = (): string =>
		screen.queryByTestId('ai-thread-inputs')?.textContent ?? '';
	await waitFor(async () => {
		await expect(queued()).toContain('On hold');
		for (const message of waiting) {
			await expect(queued()).toContain(message);
		}
	}, untilLoaded);

	const next = args.inputWrites === 'queue-full' ? DRAFT : NEXT_QUESTION;
	await userEvent.clear(draft);
	await userEvent.type(draft, `${next}{Enter}`);
	waiting.push(next);
	for (const [index, message] of waiting.entries()) {
		await waitFor(async () => {
			await expect(queued()).not.toContain(message);
			await expect(thread.getByText(message)).toBeVisible();
			for (const later of waiting.slice(index + 1)) {
				await expect(queued()).toContain(later);
			}
		}, untilLoaded);
	}
	const last = waiting[waiting.length - 1];
	if (last) {
		await thread.findByText(queueReply(last), undefined, untilLoaded);
	}
};
