/**
 * AI-owned. Generated and maintained by coding agents alongside the specs that
 * use it. Do not hand-edit: regenerate it with the spec that needs the change.
 */
import { type Locator, type Page } from '@playwright/test';

import type { ContextLink, PanelPluginSpec } from './dashboard-spec.types';
import { SINGLE_PANEL_ID } from '../testdata/dashboards/panels';

import { comboboxAt } from './combobox';
import { getViaApi } from './dashboards';
import { inputField } from './input';
import { driver } from './kit';
import { test as editorTest } from './panel-editor';

// The panel editor's config editors with UI of their own: thresholds,
// secondary axes and context links.

/**
 * One `axes.secondary` entry, by its position in the list. A new axis opens the
 * axis pane; `Axes.save` returns to its card, where `edit` and `remove` live.
 */
export interface SecondaryAxisRow {
	/** The axis's fields in the pane. */
	root(): Locator;
	label(): Locator;
	view(): Locator;
	/** A ToggleGroup button: `secondary-axis-<index>-side-button-<value>`. */
	side(value: 'left' | 'right'): Locator;
	softMin(): Locator;
	softMax(): Locator;
	/** Binds a series to the axis, by the name the list shows. */
	pickSeries(name: string): Promise<void>;
	edit(): Locator;
	remove(): Locator;
}

export interface Axes {
	/** A ToggleGroup button of the primary axis's side. */
	primarySide(value: 'left' | 'right'): Locator;
	addButton(): Locator;
	/** One axis's form, in place of the config pane while it is open. */
	pane(): Locator;
	/** Keeps the edits and returns to the config pane. */
	save(): Locator;
	/** Returns to the config pane, asking first when there are edits to drop. */
	back(): Locator;
	/** The primary axis's card, shown once there is a secondary axis. */
	primaryView(): Locator;
	primaryEdit(): Locator;
	row(index: number): SecondaryAxisRow;
}

/** The label variant TimeSeries, Bar and Area use. */
export interface ThresholdRow {
	value(): Locator;
	label(): Locator;
	save(): Locator;
}

export interface Thresholds {
	addButton(): Locator;
	row(index: number): ThresholdRow;
}

export interface ContextLinks {
	addButton(): Locator;
	headerAdd(): Locator;
	dialog(): Locator;
	label(): Locator;
	url(): Locator;
	save(): Locator;
	item(index: number): Locator;
	/**
	 * Closes the URL field's suggestion popover, which otherwise keeps the
	 * dialog reflowing so buttons never settle. Escape would dismiss the whole
	 * dialog.
	 */
	blurFields(): Promise<void>;
}

export interface SavedPanel {
	plugin: PanelPluginSpec;
	links: ContextLink[];
}

export interface PanelConfig {
	thresholds: Thresholds;
	axes: Axes;
	contextLinks: ContextLinks;
	/** The plugin spec and links as persisted, straight from the API. */
	saved(dashboardId: string, panelId?: string): Promise<SavedPanel>;
}

function panelConfigDriver(page: Page): PanelConfig {
	const contextLinkLabel = (): Locator => page.getByTestId('context-link-label');

	return {
		thresholds: {
			addButton: () => page.getByTestId('panel-editor-v2-add-threshold'),
			row: (index) => ({
				value: () => page.getByTestId(`threshold-value-${index}`),
				label: () => page.getByTestId(`threshold-label-${index}`),
				save: () => page.getByTestId(`threshold-save-${index}`),
			}),
		},
		axes: {
			primarySide: (value) =>
				page.getByTestId(`panel-editor-v2-axis-side-button-${value}`),
			addButton: () => page.getByTestId('panel-editor-v2-add-axis'),
			pane: () => page.getByTestId('axis-pane'),
			save: () => page.getByTestId('axis-pane-save'),
			back: () => page.getByTestId('axis-pane-back'),
			primaryView: () => page.getByTestId('primary-axis-view-0'),
			primaryEdit: () => page.getByTestId('primary-axis-edit-0'),
			row: (index) => {
				const prefix = `secondary-axis-${index}`;
				return {
					root: () => page.getByTestId(prefix),
					label: () => inputField(page, `${prefix}-label`),
					side: (value) => page.getByTestId(`${prefix}-side-button-${value}`),
					softMin: () => page.getByTestId(`${prefix}-soft-min`),
					softMax: () => page.getByTestId(`${prefix}-soft-max`),
					pickSeries: (name) =>
						comboboxAt(page, page.getByTestId(`${prefix}-series`)).pick(name),
					view: () => page.getByTestId(`secondary-axis-view-${index}`),
					edit: () => page.getByTestId(`secondary-axis-edit-${index}`),
					remove: () => page.getByTestId(`secondary-axis-remove-${index}`),
				};
			},
		},
		contextLinks: {
			addButton: () => page.getByTestId('panel-editor-v2-add-link'),
			headerAdd: () => page.getByTestId('panel-editor-v2-add-link-header'),
			dialog: () => page.getByTestId('context-link-dialog'),
			label: contextLinkLabel,
			url: () => page.getByTestId('context-link-url'),
			save: () => page.getByTestId('context-link-save'),
			item: (index) => page.getByTestId(`context-link-item-${index}`),
			async blurFields() {
				await contextLinkLabel().focus();
			},
		},
		async saved(dashboardId, panelId = SINGLE_PANEL_ID) {
			const { spec } = await getViaApi(page, dashboardId);
			const panel = spec.panels[panelId].spec;
			return { plugin: panel.plugin.spec, links: panel.links ?? [] };
		},
	};
}

const withPanelConfig = driver('config', ({ page }) => panelConfigDriver(page));

export const test = withPanelConfig(editorTest);

export * from './panel-editor';
