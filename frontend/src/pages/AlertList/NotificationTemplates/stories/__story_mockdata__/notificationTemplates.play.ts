/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, userEvent, waitFor, within } from 'storybook/test';

import {
	canList,
	listedTemplates,
	type NotificationTemplatesArgs,
} from '../NotificationTemplates.stories.mocks';
import {
	canCreate,
	type NotificationTemplatesNewArgs,
} from '../NotificationTemplatesNew.stories.mocks';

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

/** Saving without a name flags the field instead of creating anything. */
export const saveWithoutName = async ({
	canvasElement,
	args,
}: PlayContext<NotificationTemplatesNewArgs>): Promise<void> => {
	if (!canCreate(args)) {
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
