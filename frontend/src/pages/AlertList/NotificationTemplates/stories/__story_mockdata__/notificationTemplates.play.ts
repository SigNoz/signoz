/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { NOTIFICATION_TEMPLATE_SEEDS } from '../../mocks';
import {
	canDelete,
	canList,
	listedTemplates,
	type NotificationTemplatesArgs,
} from '../NotificationTemplates.stories.mocks';
import {
	canCreate,
	type NotificationTemplatesNewArgs,
} from '../NotificationTemplatesNew.stories.mocks';
import {
	canListTemplate,
	canUpdateTemplate,
	editedTemplate,
	type NotificationTemplatesEditArgs,
} from '../NotificationTemplatesEdit.stories.mocks';

interface PlayContext<TArgs> {
	canvasElement: HTMLElement;
	args: TArgs;
}

/** The page settles after its own permission check, past the 1s default. */
const UNTIL_LOADED = { timeout: 15_000 };

const isLocked = (element: HTMLElement): boolean =>
	element.hasAttribute('disabled') ||
	element.getAttribute('aria-disabled') === 'true';

export const expectLocked = (
	element: HTMLElement,
	locked = true,
): Promise<void> =>
	waitFor(() => expect(isLocked(element)).toBe(locked), UNTIL_LOADED);

/** Typing part of one name leaves only the rows whose name contains it. */
export const searchByName = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesArgs>): Promise<void> => {
	const rows = listedTemplates(args);
	const target = rows.find((row) => row.id === 'tpl-k8s-pod');
	if (!target) {
		return;
	}

	const canvas = within(canvasElement);
	await canvas.findByTestId(
		`template-row-${target.id}-name`,
		undefined,
		UNTIL_LOADED,
	);
	const search = canvas.getByTestId('templates-search-field');
	await expectLocked(search, false);
	await userEvent.type(search, 'kubernetes');

	const kept = rows.filter((row) =>
		row.name.toLowerCase().includes('kubernetes'),
	);
	await waitFor(
		() =>
			expect(canvas.getAllByTestId(/^template-row-.+-name$/)).toHaveLength(
				kept.length,
			),
		UNTIL_LOADED,
	);
};

/** A search no name matches swaps the table for the no-results state. */
export const searchWithoutMatch = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesArgs>): Promise<void> => {
	if (listedTemplates(args).length === 0) {
		return;
	}

	const canvas = within(canvasElement);
	const search = await canvas.findByTestId(
		'templates-search-field',
		undefined,
		UNTIL_LOADED,
	);
	await expectLocked(search, false);
	await userEvent.type(search, 'no-such-template');

	await canvas.findByText('No matching templates', undefined, UNTIL_LOADED);
};

/** The list denied: the callout replaces the table and the search locks. */
export const expectListDenied = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesArgs>): Promise<void> => {
	if (canList(args) || args.authzState !== 'loaded') {
		return;
	}

	const canvas = within(canvasElement);
	await canvas.findByText(/is not authorized/, undefined, UNTIL_LOADED);
	await expectLocked(
		await canvas.findByTestId('templates-search-field', undefined, UNTIL_LOADED),
	);
};

/** Create denied: New Template stays in the header, locked. */
export const expectCreateLocked = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesArgs>): Promise<void> => {
	const create = await within(canvasElement).findByTestId(
		'templates-create',
		undefined,
		UNTIL_LOADED,
	);
	await expectLocked(create, !canCreate(args));
};

const showsCreateForm = (args: NotificationTemplatesNewArgs): boolean =>
	args.authzState !== 'loading' && canCreate(args);

/** Saving without a name flags the field instead of creating anything. */
export const saveWithoutName = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesNewArgs>): Promise<void> => {
	if (!showsCreateForm(args)) {
		return;
	}

	const canvas = within(canvasElement);
	const save = await canvas.findByTestId(
		'template-save',
		undefined,
		UNTIL_LOADED,
	);
	await expectLocked(save, false);
	await userEvent.click(save);

	await expect(
		await canvas.findByTestId('template-name-error', undefined, UNTIL_LOADED),
	).toHaveTextContent('Template name is required');
};

/** The form renders only once the create check has answered and allows it. */
const IF_BLOCK = '{{ if $alert.is_firing }}';

/** Insert block → If drops the conditional into the body. */
export const insertIfBlock = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesNewArgs>): Promise<void> => {
	if (!showsCreateForm(args)) {
		return;
	}

	const canvas = within(canvasElement);
	const body = await canvas.findByTestId(
		'template-body-markdown',
		undefined,
		UNTIL_LOADED,
	);
	await userEvent.click(canvas.getByTestId('template-insert-block'));
	await userEvent.click(
		await screen.findByTestId('template-block-if', undefined, UNTIL_LOADED),
	);

	await waitFor(
		() => expect(body.querySelector('.cm-content')).toHaveTextContent(IF_BLOCK),
		UNTIL_LOADED,
	);
};

/** The help toggle closes the Template help sidebar. */
export const hideTemplateHelp = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesNewArgs>): Promise<void> => {
	if (!showsCreateForm(args)) {
		return;
	}

	const canvas = within(canvasElement);
	await canvas.findByTestId('template-help-sidebar', undefined, UNTIL_LOADED);
	await userEvent.click(canvas.getByTestId('template-help-toggle'));

	await waitFor(
		() =>
			expect(
				canvas.queryByTestId('template-help-sidebar'),
			).not.toBeInTheDocument(),
		UNTIL_LOADED,
	);
	await expect(canvas.getByTestId('template-help-toggle')).toHaveAttribute(
		'aria-pressed',
		'false',
	);
};

/** The create page refuses to render and names the missing permission. */
export const expectCreatePageDenied = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesNewArgs>): Promise<void> => {
	if (canCreate(args) || args.authzState !== 'loaded') {
		return;
	}

	const canvas = within(canvasElement);
	await canvas.findByText(
		'Uh-oh! You are not authorized',
		undefined,
		UNTIL_LOADED,
	);
	await expect(canvas.queryByTestId('template-save')).not.toBeInTheDocument();
};

/** Opens the first row's actions menu; the menu renders under `document.body`. */
const openRowActions = async (
	canvasElement: HTMLElement,
	templateId: string,
): Promise<void> => {
	await userEvent.click(
		await within(canvasElement).findByTestId(
			`template-actions-${templateId}`,
			undefined,
			UNTIL_LOADED,
		),
	);
	await screen.findByTestId(
		`template-actions-${templateId}-open`,
		undefined,
		UNTIL_LOADED,
	);
};

/** The row's actions: View, Open in New Tab, Copy Link and Delete. */
export const openActionsMenu = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesArgs>): Promise<void> => {
	const [target] = listedTemplates(args);
	if (!target) {
		return;
	}

	await openRowActions(canvasElement, target.id);

	await expect(
		(await screen.findAllByText('Open in New Tab'))[0],
	).toBeInTheDocument();
	await expect((await screen.findAllByText('Copy Link'))[0]).toBeInTheDocument();
	await expectLocked(
		screen.getByTestId(`template-actions-${target.id}-delete`),
		!canDelete(args),
	);
};

/** Confirming the delete takes the template out of the table. */
export const deleteTemplate = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesArgs>): Promise<void> => {
	const [target] = listedTemplates(args);
	if (!target || !canDelete(args)) {
		return;
	}

	await openRowActions(canvasElement, target.id);
	const remove = screen.getByTestId(`template-actions-${target.id}-delete`);
	await expectLocked(remove, false);
	await userEvent.click(remove);

	await userEvent.click(
		await screen.findByRole('button', { name: 'Delete' }, UNTIL_LOADED),
	);

	await waitFor(
		() =>
			expect(
				within(canvasElement).queryByTestId(`template-row-${target.id}-name`),
			).not.toBeInTheDocument(),
		UNTIL_LOADED,
	);
};

/** Delete denied: the menu still opens, with its Delete row locked. */
export const expectDeleteLocked = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesArgs>): Promise<void> => {
	const [target] = listedTemplates(args);
	if (!target) {
		return;
	}

	await openRowActions(canvasElement, target.id);
	await expectLocked(
		screen.getByTestId(`template-actions-${target.id}-delete`),
		!canDelete(args),
	);
};

/** The saved template fills the form, and Save follows `update`. */
export const expectPrefilledForm = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesEditArgs>): Promise<void> => {
	const template = editedTemplate(args);
	if (!template || args.dataState !== 'loaded' || !canListTemplate(args)) {
		return;
	}

	const canvas = within(canvasElement);
	await expect(
		await canvas.findByTestId('template-name-field', undefined, UNTIL_LOADED),
	).toHaveValue(template.name);
	await expect(canvas.getByTestId('template-title-field')).toHaveValue(
		template.title,
	);
	await expectLocked(
		canvas.getByTestId('template-save'),
		!canUpdateTemplate(args),
	);
};

/** The request is still in flight: the skeleton stands in for the form. */
export const expectTemplateLoading = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesEditArgs>): Promise<void> => {
	if (args.dataState !== 'loading' || !canListTemplate(args)) {
		return;
	}

	const canvas = within(canvasElement);
	await canvas.findByTestId('template-edit-page', undefined, UNTIL_LOADED);
	await new Promise((resolve) => {
		setTimeout(resolve, 1500);
	});
	await expect(canvas.queryByTestId('template-form')).not.toBeInTheDocument();
};

/** A failed request, or an id the backend does not have, shows the retry state. */
export const expectTemplateLoadFailed = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesEditArgs>): Promise<void> => {
	const fails =
		args.dataState === 'error' ||
		(args.dataState === 'loaded' && !editedTemplate(args));
	if (!fails || !canListTemplate(args)) {
		return;
	}

	const canvas = within(canvasElement);
	await canvas.findByText(
		'Failed to load notification template',
		undefined,
		UNTIL_LOADED,
	);
	await expect(canvas.queryByTestId('template-form')).not.toBeInTheDocument();
};

/** The edit page refuses to render without `list`. */
export const expectEditPageDenied = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesEditArgs>): Promise<void> => {
	if (canListTemplate(args) || args.authzState !== 'loaded') {
		return;
	}

	const canvas = within(canvasElement);
	await canvas.findByText(
		'Uh-oh! You are not authorized',
		undefined,
		UNTIL_LOADED,
	);
	await expect(canvas.queryByTestId('template-form')).not.toBeInTheDocument();
};

const libraryCardIds = (drawer: HTMLElement): string[] =>
	within(drawer)
		.queryAllByTestId(/^template-library-card-/)
		.map((card) => card.getAttribute('data-testid') ?? '');

/** Browse templates opens the drawer listing every saved template. */
export const browseTemplates = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesNewArgs>): Promise<void> => {
	if (!showsCreateForm(args)) {
		return;
	}

	const canvas = within(canvasElement);
	await userEvent.click(
		await canvas.findByTestId('template-browse', undefined, UNTIL_LOADED),
	);
	const drawer = await screen.findByTestId(
		'template-library-drawer',
		undefined,
		UNTIL_LOADED,
	);
	await waitFor(
		() =>
			expect(libraryCardIds(drawer)).toEqual(
				NOTIFICATION_TEMPLATE_SEEDS.map(({ id }) => `template-library-card-${id}`),
			),
		UNTIL_LOADED,
	);
};

/** On Edit the drawer lists every template but the one open. */
export const browseOtherTemplates = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesEditArgs>): Promise<void> => {
	const template = editedTemplate(args);
	if (!template || args.dataState !== 'loaded' || !canListTemplate(args)) {
		return;
	}

	const canvas = within(canvasElement);
	await userEvent.click(
		await canvas.findByTestId('template-browse', undefined, UNTIL_LOADED),
	);
	const drawer = await screen.findByTestId(
		'template-library-drawer',
		undefined,
		UNTIL_LOADED,
	);
	await waitFor(
		() =>
			expect(libraryCardIds(drawer)).toEqual(
				NOTIFICATION_TEMPLATE_SEEDS.filter(({ id }) => id !== template.id).map(
					({ id }) => `template-library-card-${id}`,
				),
			),
		UNTIL_LOADED,
	);
};

/** The Preview tab renders the saved title and body with sample alerts. */
export const previewTemplate = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesEditArgs>): Promise<void> => {
	const template = editedTemplate(args);
	if (!template || args.dataState !== 'loaded' || !canListTemplate(args)) {
		return;
	}

	const canvas = within(canvasElement);
	await userEvent.click(
		await canvas.findByTestId(
			'template-body-tabs-item-preview',
			undefined,
			UNTIL_LOADED,
		),
	);
	const [title] = await canvas.findAllByTestId(
		'template-preview-title',
		undefined,
		UNTIL_LOADED,
	);
	await expect(title.textContent).not.toContain('$');
};
