import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	enterUnknownRelation,
	showJsonEditor,
} from './__story_mockdata__/roleEditor.play';
import {
	openLogsCard,
	openSelectorWizard,
	roleEditorMocks,
	type RoleEditorArgs,
	save,
} from './RoleEditor.stories.mocks';

import SettingsPage from '../../../Settings';

const pageStory = storyMocks(roleEditorMocks, { layout: 'app' });

/**
 * Creating or editing a custom role, through the permission wizard or the JSON
 * editor. Gated on authz permissions.
 *
 * Route: `/settings/roles/new` and `/settings/roles/:roleId/edit`.
 */
const meta = {
	title: 'Pages/Settings/Role Editor',
	tags: ['authz', 'beta', 'play'],
	component: SettingsPage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<RoleEditorArgs>;

export default meta;

type Story = StoryObj<RoleEditorArgs>;

/**
 * Writing a role from scratch: a name, and a card per resource where each verb
 * is granted over everything, over named objects, or not at all.
 */
export const Default: Story = {};

/** The same editor over a role that already grants a good deal. */
export const EditExisting: Story = {
	args: { mode: 'edit' },
};

/** Loading: the role being edited is still on its way, so the editor holds a skeleton. */
export const Loading: Story = {
	args: { mode: 'edit', dataState: 'loading' },
};

/** The JSON the API stores, which is the other way the same grant is written. */
export const JsonEditor: Story = {
	args: { mode: 'edit', editor: 'json' },
	play: showJsonEditor,
};

/**
 * A grant whose relation the schema does not list, which schema validation
 * underlines and reports under the editor, keeping the role from being saved.
 */
export const JsonUnknownRelation: Story = {
	args: { mode: 'edit', editor: 'json' },
	play: enterUnknownRelation,
};

/**
 * An unlicensed instance, where custom roles do not exist: the editor refuses
 * rather than letting a role be written that cannot be saved.
 */
export const Unlicensed: Story = {
	args: { license: 'community-enterprise' },
};

/**
 * The selector hint on the resource cards, held open: the tallest tooltip in
 * settings, two lines of prose around a docs link. It only exists on a verb
 * scoped to named objects that already has some, so this edits a role that
 * grants those and expands every card to reach them.
 */
export const Tooltips: Story = {
	args: { tooltipsOpen: true, mode: 'edit' },
	play: async ({ canvasElement }): Promise<void> => {
		await userEvent.click(
			await within(canvasElement).findByTestId('expand-all-button', undefined, {
				timeout: 15_000,
			}),
		);
	},
};

/** The copy action over the JSON editor, which the resource cards replace. */
export const TooltipsInJsonEditor: Story = {
	args: { tooltipsOpen: true, mode: 'edit', editor: 'json' },
	play: showJsonEditor,
};

/** The Logs card's first verb granted over everything instead of nothing. */
export const PermissionEditorScope: Story = {
	play: async ({ canvasElement }): Promise<void> => {
		const card = await openLogsCard(canvasElement);
		const [all] = await within(card).findAllByText('All');

		await userEvent.click(all);
	},
};

/** The selector wizard, opened from a Logs verb scoped to named objects. */
export const TelemetrySelectorWizard: Story = {
	play: async ({ canvasElement }): Promise<void> => {
		await openSelectorWizard(canvasElement);
	},
};

/** The Key dropdown open, showing the three supported telemetry grant keys. */
export const TelemetryKeyDropdown: Story = {
	play: async ({ canvasElement }): Promise<void> => {
		await openSelectorWizard(canvasElement);

		await userEvent.click(screen.getByTestId('wizard-key-select-logs-read'));
		await screen.findByTestId(
			'wizard-key-option-signoz.workspace.key.id-logs-read',
		);
		await screen.findByTestId(
			'wizard-key-option-resource.service.name-logs-read',
		);
		await screen.findByTestId(
			'wizard-key-option-resource.deployment.environment.name-logs-read',
		);
	},
};

/** A service-name key picked with a value: the selector rebuilds to match. */
export const TelemetryKeyScoped: Story = {
	play: async ({ canvasElement }): Promise<void> => {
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
	},
};

/**
 * A new role saved: the toast confirming it. Set Saving the role to `error` or
 * `loading` to see the page instead.
 */
export const RoleCreatedToast: Story = {
	play: async ({ canvasElement, args }): Promise<void> => {
		await userEvent.type(
			await within(canvasElement).findByTestId(
				'role-name-input-field',
				undefined,
				{
					timeout: 15_000,
				},
			),
			'release-manager',
		);
		await save(canvasElement);
		if (args.roleSave === 'success') {
			await waitFor(() =>
				expect(screen.getByText(/role created successfully/i)).toBeVisible(),
			);
		}
	},
};

/**
 * An existing role's description changed and saved: the toast confirming it.
 * Set Saving the role to `error` or `loading` to see the page instead.
 */
export const RoleUpdatedToast: Story = {
	args: { mode: 'edit' },
	play: async ({ canvasElement, args }): Promise<void> => {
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
	},
};
