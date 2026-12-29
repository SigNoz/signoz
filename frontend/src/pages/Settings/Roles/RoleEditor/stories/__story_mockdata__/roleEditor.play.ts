/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { buildRoleReadPermission } from 'lib/authz/hooks/useAuthZ/permissions/role.permissions';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { grantsAll } from '@/storybook/access/access';
import {
	blurActiveElement,
	findMonacoEditor,
	setMonacoText,
} from '@/storybook/play/monacoEditor';

import {
	CUSTOM_ROLE_NAME,
	type RoleEditorArgs,
} from '../RoleEditor.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: RoleEditorArgs;
}

const PAGE_LOAD = { timeout: 15_000 };

/**
 * A relation the schema's enum does not list. The JSON parses, so only schema
 * validation can flag it.
 */
const UNKNOWN_RELATION_JSON = JSON.stringify(
	[
		{
			objectGroup: {
				resource: { kind: 'dashboard', type: 'metaresource' },
				selectors: ['*'],
			},
			relation: 'approve',
		},
	],
	null,
	2,
);

const UNKNOWN_RELATION_LINE =
	UNKNOWN_RELATION_JSON.split('\n').findIndex((line) =>
		line.includes('"relation"'),
	) + 1;

/** Custom roles need a valid license, and editing one needs the role and `read` on it. */
const showsJsonEditor = (args: RoleEditorArgs): boolean =>
	args.editor === 'json' &&
	(args.license === 'cloud' || args.license === 'enterprise') &&
	(args.mode === 'create' ||
		(args.dataState === 'loaded' &&
			(args.authzState === 'error' ||
				grantsAll(args, buildRoleReadPermission(CUSTOM_ROLE_NAME)))));

const findJsonEditor = async ({
	canvasElement,
}: PlayContext): Promise<HTMLElement> => {
	const editor = await within(canvasElement).findByTestId(
		'json-editor',
		undefined,
		PAGE_LOAD,
	);

	await findMonacoEditor(editor);

	return editor;
};

export const showJsonEditor = async (context: PlayContext): Promise<void> => {
	if (!showsJsonEditor(context.args)) {
		return;
	}

	await findJsonEditor(context);
	blurActiveElement();
};

export const enterUnknownRelation = async (
	context: PlayContext,
): Promise<void> => {
	if (!showsJsonEditor(context.args)) {
		return;
	}

	const editor = await findJsonEditor(context);

	await setMonacoText('json', UNKNOWN_RELATION_JSON);
	await findMonacoEditor(editor, 'approve');
	await waitFor(
		() =>
			expect(
				within(editor).getByTestId('json-editor-schema-error'),
			).toHaveTextContent(`Line ${UNKNOWN_RELATION_LINE}:`),
		PAGE_LOAD,
	);
	blurActiveElement();
};

/** Opens the Logs card and returns it. */
const openLogsCard = async (
	canvasElement: HTMLElement,
): Promise<HTMLElement> => {
	const header = await within(canvasElement).findByRole(
		'button',
		{ name: /^Logs:/ },
		{ timeout: 15_000 },
	);

	await userEvent.click(header);

	return header.parentElement as HTMLElement;
};

/** Opens the telemetry selector wizard from the Logs read verb and returns its dialog. */
const openSelectorWizard = async (
	canvasElement: HTMLElement,
): Promise<HTMLElement> => {
	const card = await openLogsCard(canvasElement);
	const [onlySelected] = await within(card).findAllByText('Only selected');

	await userEvent.click(onlySelected);
	await userEvent.click(
		await within(card).findByRole('button', { name: 'Wizard' }),
	);

	return screen.findByRole('dialog', { name: 'Selector Wizard' });
};

/** Clicks save once the permission check behind the button has answered. */
const save = async (canvasElement: HTMLElement): Promise<void> => {
	const button = await waitFor(
		async () => {
			const found = within(canvasElement).getByTestId('save-button');

			await expect(found).not.toHaveAttribute('aria-disabled', 'true');

			return found;
		},
		{ timeout: 15_000 },
	);

	await userEvent.click(button);
};

export const expandAllCards = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await userEvent.click(
		await within(canvasElement).findByTestId('expand-all-button', undefined, {
			timeout: 15_000,
		}),
	);
};

export const grantLogsReadToAll = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const card = await openLogsCard(canvasElement);
	const [all] = await within(card).findAllByText('All');

	await userEvent.click(all);
};

export const openTelemetrySelectorWizard = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await openSelectorWizard(canvasElement);
};

export const openTelemetryKeyDropdown = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await openSelectorWizard(canvasElement);

	await userEvent.click(screen.getByTestId('wizard-key-select-logs-read'));
	await screen.findByTestId(
		'wizard-key-option-signoz.workspace.key.id-logs-read',
	);
	await screen.findByTestId('wizard-key-option-resource.service.name-logs-read');
	await screen.findByTestId(
		'wizard-key-option-resource.deployment.environment.name-logs-read',
	);
};

export const scopeTelemetryKeyToService = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await openSelectorWizard(canvasElement);

	await userEvent.click(screen.getByTestId('wizard-key-select-logs-read'));
	await userEvent.click(
		await screen.findByTestId(
			'wizard-key-option-resource.service.name-logs-read',
		),
	);
	await userEvent.type(
		screen.getByTestId('wizard-value-input-logs-read-field'),
		'checkout',
	);
	await expect(
		screen.getByTestId('wizard-selector-input-logs-read-field'),
	).toHaveValue('builder_query/resource.service.name/checkout');
};

export const createRole = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	await userEvent.type(
		await within(canvasElement).findByTestId('role-name-input-field', undefined, {
			timeout: 15_000,
		}),
		'release-manager',
	);
	await save(canvasElement);
	if (args.roleSave === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/role created successfully/i)).toBeVisible(),
		);
	}
};

export const updateRoleDescription = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	const description = await within(canvasElement).findByTestId(
		'role-description-input-field',
		undefined,
		{ timeout: 15_000 },
	);

	await waitFor(() => expect(description).not.toHaveValue(''), {
		timeout: 15_000,
	});
	await userEvent.type(description, ' Also pages the secondary.');
	await save(canvasElement);
	if (args.roleSave === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/role updated successfully/i)).toBeVisible(),
		);
	}
};
