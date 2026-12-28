/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { showsRunningThread } from '../AIAssistantPage.stories.mocks';
import { pickContexts, typeDraft } from './aiAssistant.play';
import { typeDraft as typeModalDraft } from './aiAssistantModal.play';
import { typeDraft as typePanelDraft } from './aiAssistantPanel.play';

type Play = typeof typeDraft;
const untilLoaded = { timeout: 15_000 };

const withInterruptMenu =
	(draft: Play, attachContext = false): Play =>
	async (context) => {
		await draft(context);
		if (!showsRunningThread(context.args)) {
			return;
		}
		if (attachContext) {
			await pickContexts(context);
		}

		await userEvent.click(
			await screen.findByTestId('ai-chat-input-stop', undefined, untilLoaded),
		);
		// The menu renders in a portal and its actions depend on the inputs query.
		await waitFor(async () => {
			const queue = screen.getByTestId('ai-chat-input-queue');
			await expect(queue).toBeVisible();
			await expect(queue).not.toHaveAttribute('aria-disabled', 'true');
			const interrupt = screen.getByTestId('ai-chat-input-interrupt');
			await expect(interrupt).toBeVisible();
			await expect(interrupt).not.toHaveAttribute('aria-disabled', 'true');
			const steer = screen.getByTestId('ai-chat-input-steer');
			await expect(steer).toBeVisible();
			await expect(steer).not.toHaveAttribute('aria-disabled', 'true');
		}, untilLoaded);
	};

export const openInterruptMenu = withInterruptMenu(typeDraft);
export const openMenuWithContext = withInterruptMenu(typeDraft, true);

export const steerWithContext: Play = async (context) => {
	await openMenuWithContext(context);
	if (!showsRunningThread(context.args)) {
		return;
	}
	const selected = screen
		.getAllByTestId('ai-context-pill-remove')
		.map((remove) =>
			remove.closest('[data-testid="ai-context-pill"]')?.getAttribute('title'),
		);
	await userEvent.click(screen.getByTestId('ai-chat-input-steer'));
	await waitFor(async () => {
		const notes = screen.getAllByTestId(/^ai-steering-/);
		const picks = within(notes[notes.length - 1]).getAllByTestId(
			'ai-context-pill',
		);
		await expect(picks.map((pill) => pill.title)).toEqual(selected);
		await expect(screen.getByTestId('ai-chat-input-textarea')).toHaveValue('');
	}, untilLoaded);
};

export const openModalInterruptMenu = withInterruptMenu(typeModalDraft);
export const openPanelInterruptMenu = withInterruptMenu(typePanelDraft);
