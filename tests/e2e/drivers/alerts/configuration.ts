import { expect, type Locator, type Page } from '@playwright/test';

import { apiDriver } from '../api';
import { comboboxAt } from '../combobox';
import { inputField } from '../input';

import { ALERTS_LIST_PATH } from './constants';

/**
 * The Alerts page's Configuration tab: planned downtime and routing policies.
 * Both lists are TanStack tables filtered by a client-side search; both forms
 * are dialogs, whose locators go through a role, a placeholder or a testid.
 */

/** The slice of `GET /api/v1/downtime_schedules` the specs assert on. */
export interface StoredDowntime {
	id: string;
	name: string;
	alertIds: string[] | null;
	scope?: string;
	schedule: { timezone: string; startTime: string; endTime?: string };
}

export interface StoredRoutingPolicy {
	id: string;
	name: string;
	expression: string;
	channels: string[];
	description?: string;
}

export interface PlannedDowntime {
	goto(): Promise<void>;
	newButton(): Locator;
	form(): Locator;
	fillName(name: string): Promise<void>;
	/** Pick a day in the Starts from / Ends on picker, at the picker's default time. */
	pickDate(field: 'Starts from' | 'Ends on', day: Date): Promise<void>;
	pickTimezone(timezone: string): Promise<void>;
	scope(value: 'All alert rules' | 'Specific alert rules'): Locator;
	rulePicker(): Locator;
	pickRule(name: string): Promise<void>;
	/** The chip for a picked rule. Labels past 20 characters are truncated. */
	pickedRule(name: string): Locator;
	save(): Promise<void>;
	/** Filter the table by name, so the row is on the first page whatever else is stored. */
	search(name: string): Promise<void>;
	row(name: string): Locator;
	remove(name: string): Promise<void>;
	list(): Promise<StoredDowntime[]>;
	byName(name: string): Promise<StoredDowntime | undefined>;
	tryDelete(name: string): Promise<void>;
}

export interface RoutingPolicies {
	goto(): Promise<void>;
	newButton(): Locator;
	/** Hover the create button and return the tooltip it shows. */
	newButtonTooltip(): Promise<Locator>;
	fill(policy: {
		name?: string;
		description?: string;
		expression?: string;
		channel?: string;
	}): Promise<void>;
	save(): Promise<void>;
	/** Filter the table by name, so the row is on the first page whatever else is stored. */
	search(name: string): Promise<void>;
	row(name: string): Locator;
	edit(name: string): Promise<void>;
	remove(name: string): Promise<void>;
	byName(name: string): Promise<StoredRoutingPolicy | undefined>;
	tryDelete(name: string): Promise<void>;
}

const DATE_PICKER_IDS = {
	'Starts from': 'downtime-start-time',
	'Ends on': 'downtime-end-time',
};

const calendarDay = (day: Date): string =>
	[
		String(day.getDate()).padStart(2, '0'),
		String(day.getMonth() + 1).padStart(2, '0'),
		day.getFullYear(),
	].join('-');

export function plannedDowntimeDriver(page: Page): PlannedDowntime {
	const api = apiDriver(page);
	const form = (): Locator => page.getByTestId('planned-downtime-form');

	const downtime: PlannedDowntime = {
		goto: async () => {
			await page.goto(
				`${ALERTS_LIST_PATH}?tab=Configuration&subTab=planned-downtime`,
			);
			await expect(downtime.newButton()).toBeVisible();
		},

		newButton: () => page.getByTestId('planned-downtime-create'),
		form,

		fillName: async (name) => {
			await form().getByRole('textbox', { name: 'Name' }).fill(name);
		},

		pickDate: async (field, day) => {
			const testId = DATE_PICKER_IDS[field];
			await form().getByTestId(testId).click();
			await page
				.getByTestId(`${testId}-calendar-button-${calendarDay(day)}`)
				.click();
			await page.getByTestId(`${testId}-apply`).click();
			await expect(page.getByTestId(`${testId}-popup`)).toHaveCount(0);
		},

		pickTimezone: async (timezone) => {
			await comboboxAt(page, form().getByTestId('downtime-timezone')).pick(
				timezone,
			);
		},

		scope: (value) => form().getByRole('radio', { name: value }),

		rulePicker: () =>
			form().getByTestId('downtime-alert-rules').getByRole('combobox'),

		pickRule: async (name) => {
			await comboboxAt(page, downtime.rulePicker()).pick(name);
		},

		pickedRule: (name) =>
			form()
				.getByTestId('downtime-alert-rule-tags')
				.getByText(name, { exact: true }),

		save: async () => {
			await form().getByRole('button', { name: 'Add downtime schedule' }).click();
			await expect(form()).toHaveCount(0);
		},

		search: async (name) => {
			await inputField(page, 'planned-downtime-search').fill(name);
		},

		row: (name) => page.locator('tbody tr').filter({ hasText: name }),

		remove: async (name) => {
			await downtime.search(name);
			await downtime
				.row(name)
				.getByRole('button', { name: `Actions for ${name}` })
				.click();
			await page.getByRole('menuitem', { name: 'Delete' }).click();
			await page.getByRole('button', { name: 'Delete Schedule' }).click();
			await expect(downtime.row(name)).toHaveCount(0);
		},

		list: async () =>
			(
				await api.get<{ data: StoredDowntime[] | null }>(
					'/api/v1/downtime_schedules',
				)
			).data ?? [],

		byName: async (name) =>
			(await downtime.list()).find((entry) => entry.name === name),

		// A schedule still naming rules refuses deletion with a 409, and those
		// rules refuse it in turn, so detach them first.
		tryDelete: async (name) => {
			const found = await downtime.byName(name).catch(() => undefined);
			if (!found) {
				return;
			}
			if ((found.alertIds ?? []).length > 0) {
				await api
					.put(`/api/v1/downtime_schedules/${found.id}`, {
						name: found.name,
						alertIds: [],
						schedule: found.schedule,
						scope: found.scope ?? '',
					})
					.catch(() => undefined);
			}
			await api.tryDel(`/api/v1/downtime_schedules/${found.id}`);
		},
	};

	return downtime;
}

export function routingPoliciesDriver(page: Page): RoutingPolicies {
	const api = apiDriver(page);
	const modal = (): Locator => page.getByTestId('routing-policy-details');

	const byName = async (
		name: string,
	): Promise<StoredRoutingPolicy | undefined> =>
		(
			(
				await api.get<{ data: StoredRoutingPolicy[] | null }>(
					'/api/v1/route_policies',
				)
			).data ?? []
		).find((entry) => entry.name === name);

	const routing: RoutingPolicies = {
		goto: async () => {
			await page.goto(
				`${ALERTS_LIST_PATH}?tab=Configuration&subTab=routing-policies`,
			);
			await expect(routing.newButton()).toBeVisible();
		},

		newButton: () => page.getByTestId('routing-policies-create'),

		newButtonTooltip: async () => {
			await routing.newButton().hover();
			return page.getByRole('tooltip');
		},

		fill: async ({ name, description, expression, channel }) => {
			if (name !== undefined) {
				await modal().getByPlaceholder('e.g. Base routing policy...').fill(name);
			}
			if (description !== undefined) {
				await modal()
					.getByPlaceholder('e.g. This is a routing policy that...')
					.fill(description);
			}
			if (expression !== undefined) {
				await modal()
					.getByPlaceholder(/^e\.g\. service\.name ==/)
					.fill(expression);
			}
			if (channel !== undefined) {
				await comboboxAt(
					page,
					modal()
						.getByTestId('routing-policy-channels-select')
						.getByRole('combobox'),
				).pick(channel);
			}
		},

		save: async () => {
			await modal().getByRole('button', { name: 'Save Routing Policy' }).click();
			await expect(modal()).toHaveCount(0);
		},

		search: async (name) => {
			await inputField(page, 'routing-policies-search').fill(name);
		},

		row: (name) => page.locator('tbody tr').filter({ hasText: name }),

		edit: async (name) => {
			await routing.search(name);
			await routing
				.row(name)
				.getByRole('button', { name: `Actions for ${name}` })
				.click();
			await page.getByRole('menuitem', { name: 'Edit' }).click();
			await expect(modal()).toBeVisible();
		},

		remove: async (name) => {
			await routing.search(name);
			await routing
				.row(name)
				.getByRole('button', { name: `Actions for ${name}` })
				.click();
			await page.getByRole('menuitem', { name: 'Delete' }).click();
			await page.getByRole('button', { name: 'Delete Routing Policy' }).click();
			await expect(routing.row(name)).toHaveCount(0);
		},

		byName,

		tryDelete: async (name) => {
			const found = await byName(name).catch(() => undefined);
			if (found) {
				await api.tryDel(`/api/v1/route_policies/${found.id}`);
			}
		},
	};

	return routing;
}
