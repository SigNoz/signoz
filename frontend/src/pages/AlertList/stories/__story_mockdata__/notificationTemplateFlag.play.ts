/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, within } from 'storybook/test';

import type { ChannelType } from './alerts';
import { templateFieldTestIdsFor } from './notificationTemplateFlag';

const PAGE_LOAD = { timeout: 15_000 };

/**
 * With the flag on, the form renders none of the kind's template fields; with
 * it off, all of them.
 */
export const expectTemplateFieldsHidden = async (
	canvasElement: HTMLElement,
	kind: ChannelType,
	enabled: boolean,
): Promise<void> => {
	const canvas = within(canvasElement);
	await canvas.findByTestId('save-channel-button', undefined, PAGE_LOAD);

	for (const testId of templateFieldTestIdsFor(kind)) {
		if (enabled) {
			await expect(canvas.queryByTestId(testId)).not.toBeInTheDocument();
		} else {
			await expect(
				await canvas.findByTestId(testId, undefined, PAGE_LOAD),
			).toBeInTheDocument();
		}
	}
};
