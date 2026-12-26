/**
 * AI-owned. Generated and maintained by coding agents alongside the specs that
 * use it. Do not hand-edit: regenerate it with the spec that needs the change.
 */
import type { Page } from '@playwright/test';

export interface EditorSelects {
	/** Picks the panel's own time window, by its exact label. */
	timePreference(label: string): Promise<void>;
}

async function select(
	page: Page,
	triggerTestId: string,
	optionLabel: string,
): Promise<void> {
	await page.getByTestId(triggerTestId).click();
	await page.getByRole('option', { name: optionLabel, exact: true }).click();
}

export function selectsAt(page: Page): EditorSelects {
	return {
		timePreference: (label) =>
			select(page, 'panel-editor-v2-time-preference', label),
	};
}
