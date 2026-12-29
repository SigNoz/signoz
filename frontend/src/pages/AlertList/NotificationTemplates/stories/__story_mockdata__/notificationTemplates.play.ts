/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { filterTemplates } from '../../utils';
import {
	canCreate,
	canDelete,
	canUpdate,
	firstCustomTemplate,
	canList,
	listedTemplates,
	type NotificationTemplatesArgs,
} from '../NotificationTemplates.stories.mocks';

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
	const target = rows.find((row) => row.id === 'tpl-pod-restarts');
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

	const kept = filterTemplates(rows, 'kubernetes');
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
		`template-actions-${templateId}-edit`,
		undefined,
		UNTIL_LOADED,
	);
};

/** A custom row's actions: Edit, Open in New Tab, Copy Link and Delete. */
export const openActionsMenu = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesArgs>): Promise<void> => {
	const target = firstCustomTemplate(args);
	if (!target) {
		return;
	}

	await openRowActions(canvasElement, target.id);

	await expect(
		(await screen.findAllByText('Open in New Tab'))[0],
	).toBeInTheDocument();
	await expect((await screen.findAllByText('Copy Link'))[0]).toBeInTheDocument();
	await expectLocked(
		screen.getByTestId(`template-actions-${target.id}-edit`),
		!canUpdate(args, target),
	);
	await expectLocked(
		screen.getByTestId(`template-actions-${target.id}-delete`),
		!canDelete(args, target),
	);
};

/** Confirming the delete takes the template out of the table. */
export const deleteTemplate = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesArgs>): Promise<void> => {
	const target = firstCustomTemplate(args);
	if (!target || !canDelete(args, target)) {
		return;
	}

	await openRowActions(canvasElement, target.id);
	const remove = screen.getByTestId(`template-actions-${target.id}-delete`);
	await expectLocked(remove, false);
	await userEvent.click(remove);

	await userEvent.click(
		await screen.findByTestId(
			'delete-template-dialog-confirm',
			undefined,
			UNTIL_LOADED,
		),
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
	const target = firstCustomTemplate(args);
	if (!target) {
		return;
	}

	await openRowActions(canvasElement, target.id);
	await expectLocked(
		screen.getByTestId(`template-actions-${target.id}-delete`),
		!canDelete(args, target),
	);
};
