/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, waitFor, within } from 'storybook/test';

import type { ChannelType } from './alerts';
import { templateFieldsFor } from './notificationTemplateFlag';

const PAGE_LOAD = { timeout: 15_000 };

const LOCK_SELECTOR = '[data-testid^="template-lock-"]';
const TEXT_FIELD = 'input:not([type="hidden"]), textarea';

/** A field a template owns is disabled whatever the form's own state. */
export const isTemplateLocked = (field: HTMLElement): boolean =>
	field.closest(LOCK_SELECTOR) !== null;

/**
 * With the flag on, every template field of the kind sits in its lock and is
 * disabled; with it off, no lock renders at all.
 */
export const expectTemplateFieldLocks = async (
	canvasElement: HTMLElement,
	kind: ChannelType,
	enabled: boolean,
): Promise<void> => {
	const canvas = within(canvasElement);
	await canvas.findByTestId('save-channel-button', undefined, PAGE_LOAD);

	if (!enabled) {
		await expect(canvas.queryAllByTestId(/^template-lock-/)).toHaveLength(0);
		return;
	}

	for (const field of templateFieldsFor(kind)) {
		const lock = await canvas.findByTestId(
			`template-lock-${field}`,
			undefined,
			PAGE_LOAD,
		);
		const control = lock.querySelector<HTMLElement>(TEXT_FIELD);

		await expect(control).not.toBeNull();
		await waitFor(() => expect(control).toBeDisabled(), PAGE_LOAD);
	}
	await expect(canvas.queryAllByTestId(/^template-lock-/)).toHaveLength(
		templateFieldsFor(kind).length,
	);
};
