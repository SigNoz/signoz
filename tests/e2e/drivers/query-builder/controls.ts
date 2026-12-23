/**
 * AI-owned. Generated and maintained by coding agents alongside the specs that
 * use it. Do not hand-edit: regenerate it with the spec that needs the change.
 */
import { expect, type Locator, type Page } from '@playwright/test';

import { inputField } from '../input';

import { editorAt } from './editor';
import type { AddOnField, AddOns, MetricControls } from './types';

/** The options of the open `@signozhq/ui` Select or Combobox. */
const openOptions = (page: Page): Locator =>
	page.getByRole('listbox').locator('visible=true').getByRole('option');

/** Opens a `@signozhq/ui` Select or Combobox and returns its options. */
export async function openSelect(
	page: Page,
	select: Locator,
): Promise<Locator> {
	await select.click();
	await expect(select).toHaveAttribute('aria-expanded', 'true');
	return openOptions(page);
}

/** Picks `name` in a metric name selector; options load as you type. */
export async function pickMetricAt(
	page: Page,
	selector: Locator,
	name: string,
	timeout?: number,
): Promise<void> {
	const options = await openSelect(page, selector);
	await page
		.locator('[data-slot="combobox-search-input"][aria-expanded="true"]')
		.fill(name);
	// Options carry the metric's type and unit next to its name.
	await options.filter({ hasText: name }).first().click({ timeout });
	await expect(selector).toHaveText(name);
}

/** Adds `key` to a group by field. */
export async function addGroupByAt(
	page: Page,
	groupBy: Locator,
	key: string,
): Promise<void> {
	await openSelect(page, groupBy);
	await page
		.locator('[data-slot="combobox-search-input"][aria-expanded="true"]')
		.fill(key);
	await page.getByTestId(`group-by-option-${key}`).first().click();
	await page.keyboard.press('Escape');
	await expect(groupBy).toHaveAttribute('aria-expanded', 'false');
	await expect(
		groupBy.locator('[data-slot="combobox-chip"]', { hasText: key }),
	).toBeVisible();
}

export const exactly = (label: string): RegExp =>
	new RegExp(`^\\s*${label}\\s*$`);

/** A reduce-to option or value by its operator: "Sum of values in timeframe". */
export const reduceToLabel = (operator: string): RegExp =>
	new RegExp(`^\\s*${operator} of values`);

const ADD_ON_CONTENT: Record<AddOnField, string> = {
	group_by: 'group-by-content',
	having: 'having-content',
	order_by: 'order-by-content',
	limit: 'limit-content',
	legend_format: 'legend-format-content',
	reduce_to: 'reduce-to-content',
};

export function addOnsAt(page: Page, root: () => Locator): AddOns {
	const content = (field: AddOnField): Locator =>
		root().getByTestId(ADD_ON_CONTENT[field]);
	const groupBy = (): Locator => root().getByTestId('group-by');
	const addOns: AddOns = {
		toggles: () => root().locator('[data-testid^="query-add-on-"]'),
		async open(field) {
			if (await content(field).isVisible()) {
				return;
			}
			await root().getByTestId(`query-add-on-${field}`).click();
			await expect(content(field)).toBeVisible();
		},
		content,
		groupBy: {
			async add(key) {
				await addGroupByAt(page, groupBy(), key);
			},
			async remove(key) {
				await groupBy()
					.locator('[data-slot="combobox-chip"]', { hasText: key })
					.locator('[data-slot="combobox-chip-remove"]')
					.click();
			},
			async values() {
				const texts = await groupBy()
					.locator('[data-slot="combobox-chip"]')
					.allTextContents();
				return texts.map((text) => text.trim());
			},
		},
		having: editorAt(page, () => root().getByTestId('having-editor')),
		limit: () => inputField(content('limit'), 'input-Limit'),
		legend: () => inputField(content('legend_format'), 'input-Legend format'),
		reduceTo: {
			value: () => root().getByTestId('reduce-to'),
			// Labels read "<Op> of values in timeframe"; matched on the operator.
			async set(label) {
				const options = await openSelect(page, root().getByTestId('reduce-to'));
				await options.filter({ hasText: reduceToLabel(label) }).click();
				await expect(addOns.reduceTo.value()).toHaveText(reduceToLabel(label));
			},
		},
	};
	return addOns;
}

export function metricAt(page: Page, root: () => Locator): MetricControls {
	const picker = (): Locator =>
		root().locator('[data-testid^="metric-name-selector-"][role="combobox"]');
	const time = (): Locator => root().getByTestId('metrics-time-aggregation');
	const space = (): Locator =>
		root().getByTestId('metrics-space-aggregation').getByRole('combobox');
	return {
		async select(name) {
			await pickMetricAt(page, picker(), name);
		},
		input: picker,
		timeAggregation: time,
		spaceAggregation: space,
		async setTimeAggregation(label) {
			const options = await openSelect(page, time());
			await options.filter({ hasText: exactly(label) }).click();
			await expect(this.timeAggregation()).toHaveText(label);
		},
		async setSpaceAggregation(label) {
			const options = await openSelect(page, space());
			await options.filter({ hasText: exactly(label) }).click();
			await expect(this.spaceAggregation()).toHaveText(label);
		},
		async spaceOptions() {
			const options = await openSelect(page, space());
			const labels = await options.allTextContents();
			await page.keyboard.press('Escape');
			return labels.map((label) => label.trim());
		},
	};
}
