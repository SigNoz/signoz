/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { channelSpec } from '../../../stories/__story_mockdata__/alerts';
import {
	expectTemplateFieldLocks,
	isTemplateLocked,
} from '../../../stories/__story_mockdata__/notificationTemplateFlag.play';
import { expectDisabled, PAGE_LOAD } from '../../../stories/channelAuthz';
import {
	canTestChannel,
	channelFormState,
	type ChannelsEditArgs,
} from '../ChannelsEdit.stories.mocks';
import { channelTestRequests } from './channelsEdit';

interface PlayContext {
	canvasElement: HTMLElement;
	args: ChannelsEditArgs;
}

/** Native text controls only: the switches and radios keep a hidden input of their own. */
const FIELD_SELECTOR =
	'form input:not([aria-hidden="true"]):not([type="hidden"]), form textarea';

const allFields = (canvasElement: HTMLElement): HTMLElement[] =>
	Array.from(canvasElement.querySelectorAll<HTMLElement>(FIELD_SELECTOR));

/** A saved channel's name is fixed, and template-owned fields are locked. */
const editableFields = (canvasElement: HTMLElement): HTMLElement[] =>
	allFields(canvasElement).filter(
		(field) => field.id !== 'channel-name' && !isTemplateLocked(field),
	);

const SLACK_ROW_BUTTONS = /^slack-(field|action)-(remove-\d+|add)$/;

const slackRowButtons = (canvasElement: HTMLElement): HTMLElement[] =>
	within(canvasElement).queryAllByTestId(SLACK_ROW_BUTTONS);

export const expectEditableForm = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (channelFormState(args) !== 'editable') {
		return;
	}

	const save = await within(canvasElement).findByTestId(
		'save-channel-button',
		undefined,
		PAGE_LOAD,
	);

	await waitFor(
		() => expect(editableFields(canvasElement).length).toBeGreaterThan(0),
		PAGE_LOAD,
	);
	for (const field of editableFields(canvasElement)) {
		await expect(field).toBeEnabled();
	}

	await expect(save).toHaveAttribute('aria-disabled', 'true');
	await userEvent.type(editableFields(canvasElement)[0], 'x');
	await waitFor(
		() => expect(save).toHaveAttribute('aria-disabled', 'false'),
		PAGE_LOAD,
	);
};

/**
 * The permission check answers after the form has mounted editable, so the
 * fields are polled until they lock rather than read once.
 */
export const expectReadOnlyForm = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (channelFormState(args) !== 'readOnly') {
		return;
	}

	const canvas = within(canvasElement);
	const save = await canvas.findByTestId(
		'save-channel-button',
		undefined,
		PAGE_LOAD,
	);

	await waitFor(() => {
		const fields = allFields(canvasElement);

		void expect(fields.length).toBeGreaterThan(1);
		fields.forEach((field) => {
			void expect(field).toBeDisabled();
		});
	}, PAGE_LOAD);
	await expect(save).toHaveAttribute('aria-disabled', 'true');

	if (args.channelType === 'slack') {
		const buttons = slackRowButtons(canvasElement);
		const fieldCount = allFields(canvasElement).length;

		// two field rows, one action row, and an add button for each list
		await expect(buttons).toHaveLength(5);
		for (const button of buttons) {
			await userEvent.click(button);
		}

		await expect(slackRowButtons(canvasElement)).toHaveLength(5);
		await expect(allFields(canvasElement)).toHaveLength(fieldCount);
	}
};

/**
 * Switching the mode swaps which credential fields render, so a click that
 * landed would change how many fields the form holds.
 */
export const expectModeRadioLocked = async (
	context: PlayContext,
	channelType: ChannelsEditArgs['channelType'],
	radio: RegExp,
): Promise<void> => {
	const { canvasElement, args } = context;

	if (
		args.channelType !== channelType ||
		channelFormState(args) !== 'readOnly'
	) {
		return;
	}

	await expectReadOnlyForm(context);

	const fieldCount = allFields(canvasElement).length;

	await userEvent.click(
		within(canvasElement).getByRole('radio', { name: radio }),
	);

	await expect(allFields(canvasElement)).toHaveLength(fieldCount);
};

export const expectWebhookAuthLocked = (context: PlayContext): Promise<void> =>
	expectModeRadioLocked(context, 'webhook', /bearer/i);

export const expectJiraDeploymentLocked = (
	context: PlayContext,
): Promise<void> => expectModeRadioLocked(context, 'jira', /self-hosted/i);

export const expectReadOnlyFormTestLocked = async (
	context: PlayContext,
): Promise<void> => {
	const { canvasElement, args } = context;

	await expectReadOnlyForm(context);

	if (channelFormState(args) !== 'readOnly') {
		return;
	}

	await expectDisabled(
		await within(canvasElement).findByTestId('test-channel-button'),
		!canTestChannel(args),
	);
};

export const sendSavedConfig = async (context: PlayContext): Promise<void> => {
	const { canvasElement, args } = context;

	if (channelFormState(args) !== 'readOnly' || !canTestChannel(args)) {
		return;
	}

	await expectReadOnlyForm(context);

	const test = await within(canvasElement).findByTestId('test-channel-button');

	await waitFor(
		() => expect(test).toHaveAttribute('aria-disabled', 'false'),
		PAGE_LOAD,
	);
	await userEvent.click(test);
	await waitFor(() => expect(channelTestRequests()).toHaveLength(1), PAGE_LOAD);

	await expect(channelTestRequests()[0].config).toMatchObject({
		kind: args.channelType,
		spec: channelSpec(args.channelType, args.webhookAuth, args.jiraDeployment),
	});
};

export const expectJiraAdvancedFields = async (
	context: PlayContext,
): Promise<void> => {
	const { canvasElement, args } = context;

	await expectEditableForm(context);

	if (args.channelType !== 'jira' || channelFormState(args) === 'absent') {
		return;
	}

	// the advanced fields have their own card now, so nothing has to be
	// expanded before they can be read
	await expect(
		await within(canvasElement).findByTestId(
			'jira-reopen-duration-textbox-field',
			undefined,
			{ timeout: 15_000 },
		),
	).toBeVisible();
};

export const expectJiraConnectionFields = async (
	context: PlayContext,
): Promise<void> => {
	const { canvasElement, args } = context;

	await expectEditableForm(context);

	if (args.channelType !== 'jira' || channelFormState(args) === 'absent') {
		return;
	}

	const canvas = within(canvasElement);

	if (args.jiraDeployment === 'selfhosted') {
		await expect(
			await canvas.findByTestId('jira-pat-textbox-field', undefined, {
				timeout: 15_000,
			}),
		).toHaveValue('story-jira-pat');
		await expect(
			canvas.queryByTestId('jira-email-textbox'),
		).not.toBeInTheDocument();
		return;
	}

	await canvas.findByTestId('jira-email-textbox', undefined, {
		timeout: 15_000,
	});
	await expect(canvas.queryByTestId('jira-pat-textbox')).not.toBeInTheDocument();
};

export const expectTemplateLocks = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (channelFormState(args) === 'absent') {
		return;
	}

	await expectTemplateFieldLocks(
		canvasElement,
		args.channelType,
		args.notificationTemplates,
	);
};

/** The locks first, then the fields no template owns still take input. */
export const expectTemplateLockedForm = async (
	context: PlayContext,
): Promise<void> => {
	await expectTemplateLocks(context);
	await expectEditableForm(context);
};

/** The page loads the saved channel before it renders the form. */
const UNTIL_LOADED = { timeout: 15_000 };

export const clearRequiredWebhookUrl = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.channelType !== 'slack' || channelFormState(args) !== 'editable') {
		return;
	}

	const canvas = within(canvasElement);
	const webhookUrl = await canvas.findByTestId(
		'webhook-url-textbox-field',
		undefined,
		UNTIL_LOADED,
	);

	await userEvent.clear(webhookUrl);
	await userEvent.click(
		await canvas.findByTestId('save-channel-button', undefined, UNTIL_LOADED),
	);
	await screen.findByText('Webhook URL is mandatory');
};

export const sendFailingTest = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		channelFormState(args) === 'absent' ||
		!canTestChannel(args) ||
		args.testOutcome !== 'fails'
	) {
		return;
	}

	const test = await within(canvasElement).findByTestId(
		'test-channel-button',
		undefined,
		UNTIL_LOADED,
	);

	// disabled through aria-disabled while its permission check is in flight
	await waitFor(
		() => expect(test).toHaveAttribute('aria-disabled', 'false'),
		UNTIL_LOADED,
	);
	await userEvent.click(test);

	await screen.findByText('Storybook forced channel failure');
};

export const saveFailingEdit = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		args.channelType !== 'slack' ||
		channelFormState(args) !== 'editable' ||
		args.saveOutcome !== 'fails'
	) {
		return;
	}

	const canvas = within(canvasElement);

	// Save is off until the form is edited, so the failure is reached through
	// a real change rather than an empty submit.
	await userEvent.type(
		await canvas.findByTestId(
			'slack-channel-textbox-field',
			undefined,
			UNTIL_LOADED,
		),
		'-edited',
	);
	await userEvent.click(canvas.getByTestId('save-channel-button'));

	await screen.findByText('Storybook forced channel failure');
};
