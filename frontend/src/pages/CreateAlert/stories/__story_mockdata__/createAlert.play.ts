/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { EditorView } from '@uiw/react-codemirror';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	canCreateTemplate,
	canListTemplates,
	canPickStoryChannel,
	canWriteRule,
	clickFooterButton,
	deniedWriteChecks,
	offersChannelCreate,
	type createAlertMocks,
	fillValidAlert,
	hasTeamTemplatesFor,
	STORY_CHANNEL_ID,
} from '../CreateAlert.stories.mocks';

type CreateAlertArgs = PageStoryArgs<typeof createAlertMocks>;

interface PlayContext {
	canvasElement: HTMLElement;
	args: CreateAlertArgs;
}

const untilLoaded = { timeout: 15_000 };

/** Every rule type carries the banner; only the type picker has no form. */
export const enableRoutingPolicies = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.alertMode === 'select-type') {
		return;
	}

	const canvas = within(canvasElement);

	await userEvent.click(
		await canvas.findByTestId('routing-policies-switch', undefined, untilLoaded),
	);
	await waitFor(() =>
		expect(
			canvas.queryByTestId('threshold-notification-channel-select'),
		).not.toBeInTheDocument(),
	);
};

/**
 * Opens the match-type list and holds the tallest of its tooltips, "all the
 * time", whose example runs to two lines.
 */
export const openMatchTypeTooltip = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.alertMode === 'select-type') {
		return;
	}

	const select = await within(canvasElement).findByTestId(
		'alert-threshold-match-type-select',
		undefined,
		untilLoaded,
	);

	// The select opens off a mousedown on its inner selector, so a click on
	// the wrapper the test id sits on reaches nothing.
	await userEvent.click(within(select).getByRole('combobox'));

	await userEvent.hover(
		await screen.findByText('ALL THE TIME', undefined, untilLoaded),
	);
	await screen.findByText('Example:', undefined, untilLoaded);
};

/** Fills a valid rule and saves it from the footer. */
export const saveValidAlert = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.alertMode === 'select-type') {
		return;
	}

	if (!canWriteRule(args)) {
		return;
	}

	await fillValidAlert(canvasElement);
	await clickFooterButton(canvasElement, 'save-alert-rule-button');
	await waitFor(() =>
		expect(screen.getByText(/alert rule created successfully/i)).toBeVisible(),
	);
};

/** Fills a valid rule and sends a test notification from the footer. */
export const sendTestNotification = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.alertMode === 'select-type') {
		return;
	}

	if (!canWriteRule(args)) {
		return;
	}

	await fillValidAlert(canvasElement);
	await clickFooterButton(canvasElement, 'test-notification-button');
	if (args.testNotification === 'sent') {
		await waitFor(() =>
			expect(
				screen.getByText(/test notification sent successfully/i),
			).toBeVisible(),
		);
	}
};

/** Turns on repeat notifications, which reveals the interval, unit and conditions row. */
export const enableRepeatNotifications = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.alertMode === 'select-type') {
		return;
	}

	const canvas = within(canvasElement);
	const option = await canvas.findByTestId(
		'repeat-notifications-container',
		undefined,
		untilLoaded,
	);

	await userEvent.click(within(option).getByRole('switch'));
	await waitFor(() =>
		expect(canvas.getByTestId('repeat-notifications-time-input')).toBeVisible(),
	);
};

const openChannelPicker = async (canvasElement: HTMLElement): Promise<void> => {
	const canvas = within(canvasElement);
	const picker = (): HTMLElement =>
		within(canvas.getByTestId('threshold-notification-channel-select')).getByRole(
			'combobox',
		);
	// The picker is disabled until the channels load.
	await waitFor(
		() => expect(picker()).not.toHaveAttribute('disabled'),
		untilLoaded,
	);
	await userEvent.click(picker());
};

/** The story channel's option in the first threshold's picker. */
const storyChannelOption = (): Promise<HTMLElement> =>
	screen.findByTestId(
		`threshold-critical-channel-option-${STORY_CHANNEL_ID}`,
		undefined,
		untilLoaded,
	);

/**
 * The picker offers the channel but will not take it without `attach` on the
 * channel. A pending option is disabled too, so the denial is read from its
 * title.
 */
export const expectChannelLocked = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		args.alertMode === 'select-type' ||
		args.channels === 0 ||
		canPickStoryChannel(args)
	) {
		return;
	}

	await openChannelPicker(canvasElement);
	const option = await storyChannelOption();
	await waitFor(
		() =>
			expect(option).toHaveAttribute(
				'aria-description',
				expect.stringMatching(/is not authorized/),
			),
		untilLoaded,
	);
	await expect(option).toHaveAttribute('aria-disabled', 'true');
};

/**
 * A valid rule whose Save and Test notification name exactly the checks the
 * role is missing: `create`, or `attach` on rules, which a new rule is only
 * asked for on Save.
 */
export const expectWriteLocked = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		args.alertMode === 'select-type' ||
		!canPickStoryChannel(args) ||
		canWriteRule(args)
	) {
		return;
	}

	await fillValidAlert(canvasElement);
	const canvas = within(canvasElement);
	for (const testId of ['save-alert-rule-button', 'test-notification-button']) {
		await waitFor(
			() =>
				expect(canvas.getByTestId(testId)).toHaveAttribute(
					'data-denied-permissions',
					deniedWriteChecks(args),
				),
			untilLoaded,
		);
		await expect(canvas.getByTestId(testId)).toHaveAttribute(
			'aria-disabled',
			'true',
		);
	}
};

/** With no channels, the picker asks for an admin instead of offering to create one. */
export const expectNoChannelCreateLink = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		args.alertMode === 'select-type' ||
		args.channels > 0 ||
		offersChannelCreate(args)
	) {
		return;
	}

	await openChannelPicker(canvasElement);
	await screen.findByText(
		'Please ask your admin to create one.',
		undefined,
		untilLoaded,
	);
	await expect(
		screen.queryByTestId('channels-not-found-create'),
	).not.toBeInTheDocument();
};

/** The template editor exists only behind the flag, and only on a rule form. */
const showsTemplateEditor = (args: CreateAlertArgs): boolean =>
	args.notificationTemplates && args.alertMode !== 'select-type';

/**
 * Routes the rule to a channel, then opens Preview: one body per series, or
 * the error when the template APIs fail.
 */
export const openTemplatePreview = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsTemplateEditor(args)) {
		return;
	}

	const canvas = within(canvasElement);
	await fillValidAlert(canvasElement);
	await userEvent.click(
		await canvas.findByTestId(
			'notification-template-tabs-item-preview',
			undefined,
			untilLoaded,
		),
	);

	if (args.templateApi === 'failing') {
		await canvas.findByText(
			/preview couldn.t be rendered/i,
			undefined,
			untilLoaded,
		);
		return;
	}
	if (args.firingSeries === 0) {
		return;
	}
	await waitFor(
		() =>
			expect(canvas.getAllByTestId('template-preview-body')).toHaveLength(
				args.firingSeries,
			),
		untilLoaded,
	);
};

/** Opens the templates drawer: the team's templates, SigNoz's when it has none, or why there are none to show. */
export const openTemplatesLibrary = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsTemplateEditor(args)) {
		return;
	}

	await userEvent.click(
		await within(canvasElement).findByTestId(
			'notification-browse-templates',
			undefined,
			untilLoaded,
		),
	);

	if (args.authzState === 'loading') {
		return;
	}
	if (!canListTemplates(args)) {
		await screen.findByTestId(
			'permission-denied-callout',
			undefined,
			untilLoaded,
		);
		return;
	}
	if (args.templateApi === 'failing') {
		await screen.findByTestId('error-refresh-button', undefined, untilLoaded);
		return;
	}
	await screen.findByTestId(
		hasTeamTemplatesFor(args)
			? 'template-library-table'
			: 'template-library-empty',
		undefined,
		untilLoaded,
	);
};

/**
 * Appends a misspelt variable and an unclosed `if` to the message: the
 * variable is underlined as a warning, and the error blocks Save.
 */
export const breakTemplate = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsTemplateEditor(args)) {
		return;
	}

	const canvas = within(canvasElement);
	await fillValidAlert(canvasElement);

	const editor = await canvas.findByTestId(
		'notification-body-markdown',
		undefined,
		untilLoaded,
	);
	// user-event can't place the caret inside CodeMirror's contenteditable, so
	// the text goes in as a typed transaction at the end of the message.
	const view = EditorView.findFromDOM(editor);
	if (!view) {
		throw new Error('notification message editor not mounted');
	}
	view.dispatch({
		changes: {
			from: view.state.doc.length,
			insert: '\n$servce {{ if $alert.is_firing }}',
		},
		userEvent: 'input.type',
	});

	if (args.templateApi === 'failing') {
		return;
	}
	await canvas.findByTitle(/Missing on every alert/, undefined, untilLoaded);
	await waitFor(
		() =>
			expect(canvas.getByTestId('save-alert-rule-button')).toHaveAttribute(
				'aria-disabled',
				'true',
			),
		untilLoaded,
	);
};

/**
 * An edited message is no saved template, so Save as template appears beside
 * Browse templates and opens the dialog asking for the rest of the template.
 */
export const openSaveAsTemplate = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		!showsTemplateEditor(args) ||
		args.templateApi === 'failing' ||
		args.authzState === 'loading'
	) {
		return;
	}

	const canvas = within(canvasElement);
	const editor = await canvas.findByTestId(
		'notification-body-markdown',
		undefined,
		untilLoaded,
	);
	await userEvent.click(within(editor).getByRole('textbox'));
	await userEvent.keyboard(' Paged.');

	const save = await canvas.findByTestId(
		'notification-save-as-template',
		undefined,
		untilLoaded,
	);
	if (!canCreateTemplate(args)) {
		await waitFor(
			() => expect(save).toHaveAttribute('aria-disabled', 'true'),
			untilLoaded,
		);
		return;
	}
	await waitFor(
		() => expect(save).not.toHaveAttribute('aria-disabled', 'true'),
		untilLoaded,
	);
	await userEvent.click(save);
	await expect(
		await screen.findByTestId(
			'save-as-template-name-field',
			undefined,
			untilLoaded,
		),
	).toBeVisible();
};
