import {
	expect,
	type Locator,
	type Page,
	type Request,
} from '@playwright/test';

import { allowFor, SEEDED_DATA_TIMEOUT, SEEDED_TEST_BUDGET } from '../kit';
import { dismissQuickFiltersAnnouncement } from '../logs/explorer';
import { querySearchDriver, type QuerySearch } from '../querysearch';
import { wheelTo } from '../scroll';

import { eventBody } from './seed';

export const AUDIT_LOGS_PATH = '/audit-logs';

const RELATIVE_TIME = '15m';
const RUN_QUERY = 'audit-logs-run-query-btn';
const FORMAT_OPTIONS = 'periscope-btn-format-options';
const DRAWER = 'audit-log-detail-drawer';
const RELOAD_BUDGET_MS = 60_000;
const QUERY_RANGE_PATH = '/api/v5/query_range';

interface QueryRangeBody {
	compositeQuery?: { queries?: { spec?: { offset?: number } }[] };
}

type AuditFormat = 'Raw' | 'Default' | 'Column';

const FORMATS: Record<AuditFormat, { rowPrefix: string; mode: string }> = {
	Raw: { rowPrefix: 'logs-raw-row-', mode: 'raw' },
	Default: { rowPrefix: 'logs-list-row-', mode: 'list' },
	Column: { rowPrefix: 'audit-logs-table-row-', mode: 'table' },
};

const ANY_ROW = Object.values(FORMATS)
	.map(({ rowPrefix }) => `[data-testid^="${rowPrefix}"]`)
	.join(',');

export interface AuditDrawer {
	root(target?: Page): Locator;
	field(
		name: 'principal' | 'outcome' | 'event' | 'resource' | 'resource-id',
	): Locator;
	body(): Locator;
	/** Press copy link and return the clipboard text. */
	copyLink(): Promise<string>;
}

export interface AuditLogs {
	search: QuerySearch;
	/** The query search of another tab, such as one opened from a link. */
	searchOf(target: Page): QuerySearch;
	drawer: AuditDrawer;
	/** Open the page filtered to `email`, reloading until its newest event renders. */
	gotoUntil(email: string): Promise<void>;
	/** Narrow the list to one principal, through the query bar. */
	filterTo(expression: string): Promise<void>;
	/** Pick a format in the options menu and wait until the url carries it. */
	setFormat(format: AuditFormat): Promise<void>;
	rows(target?: Page): Locator;
	rowByBody(text: string, target?: Page): Locator;
	/** A row by log id, in any format. */
	rowById(logId: string, target?: Page): Locator;
	/** Rows of the Column format that a link marked. */
	linkedRows(target?: Page): Locator;
	/** Open the row's details drawer from any format. */
	open(row: Locator): Promise<void>;
	/** Resolves with the list request for the page starting at `offset`. */
	pageRequest(offset: number): Promise<Request>;
	/** Wheel the Column table down until `body` renders. */
	scrollUntil(body: string): Promise<void>;
	activeLogId(target?: Page): string;
	openInNewTab(url: string): Promise<Page>;
}

export function auditLogsDriver(page: Page): AuditLogs {
	const search = querySearchDriver(page, { runTestId: RUN_QUERY });
	const rows = (target: Page = page): Locator => target.locator(ANY_ROW);

	const drawer: AuditDrawer = {
		root: (target = page) => target.getByTestId(DRAWER),
		field: (name) => drawer.root().getByTestId(`audit-log-detail-${name}`),
		body: () => drawer.root().getByTestId('audit-log-detail-body'),
		copyLink: async () => {
			await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
			await drawer.root().getByTestId('audit-log-detail-copy-link').click();
			await expect(page.getByText('Copied to clipboard')).toBeVisible();
			return page.evaluate(() => navigator.clipboard.readText());
		},
	};

	const audit: AuditLogs = {
		search,
		searchOf: (target) => querySearchDriver(target, { runTestId: RUN_QUERY }),
		drawer,

		gotoUntil: async (email) => {
			allowFor(SEEDED_TEST_BUDGET);
			await dismissQuickFiltersAnnouncement(page);
			await page.goto(`${AUDIT_LOGS_PATH}?relativeTime=${RELATIVE_TIME}`);
			await expect(page.getByTestId(FORMAT_OPTIONS)).toBeVisible();
			await audit.filterTo(email);
			let attempt = 0;
			await expect(async () => {
				if (attempt > 0) {
					await page.reload();
				}
				attempt += 1;
				await expect(audit.rowByBody(eventBody(email, 0)).first()).toBeVisible({
					timeout: 10_000,
				});
			}).toPass({ timeout: RELOAD_BUDGET_MS, intervals: [1_000] });
		},

		filterTo: async (email) => {
			await search.apply(`signoz.principal.email = '${email}'`);
		},

		setFormat: async (format) => {
			const trigger = page.getByTestId(FORMAT_OPTIONS);
			const option = page.getByTestId(`format-option-${FORMATS[format].mode}`);
			const applied = new RegExp(`%22format%22%3A%22${FORMATS[format].mode}%22`);

			await expect(async () => {
				if (!(await option.isVisible())) {
					await trigger.click();
					await expect(option).toBeVisible();
				}
				await option.click();
				await expect(page).toHaveURL(applied, { timeout: 3_000 });
			}).toPass({ timeout: 20_000 });

			await trigger.click();
			await expect(option).toBeHidden();
		},

		rows,
		rowByBody: (text, target = page) => rows(target).filter({ hasText: text }),
		rowById: (logId, target = page) =>
			target.locator(`[data-testid$="-row-${logId}"]`),
		linkedRows: (target = page) =>
			target.locator('[data-testid^="audit-logs-table-row-"][class*="linkedRow"]'),

		open: async (row) => {
			const isColumn = (await row.getAttribute('data-testid'))?.startsWith(
				FORMATS.Column.rowPrefix,
			);
			// The table handles a click on a cell, not on the row.
			await (isColumn ? row.locator('td').nth(1) : row).click();
			await expect(drawer.root()).toBeVisible();
		},

		pageRequest: (offset) =>
			page.waitForRequest(
				(request) =>
					request.method() === 'POST' &&
					request.url().includes(QUERY_RANGE_PATH) &&
					(request.postDataJSON() as QueryRangeBody).compositeQuery?.queries?.[0]
						?.spec?.offset === offset,
			),

		scrollUntil: async (body) => {
			allowFor(SEEDED_TEST_BUDGET);
			await expect(async () => {
				const target = audit.rowByBody(body).first();
				if (await target.count()) {
					await expect(target).toBeVisible();
					return;
				}
				await wheelTo(rows().last());
				await page.mouse.wheel(0, 4_000);
				expect(await audit.rowByBody(body).count()).toBeGreaterThan(0);
			}).toPass({ timeout: SEEDED_DATA_TIMEOUT, intervals: [500] });
		},

		activeLogId: (target = page) => {
			const value = new URL(target.url()).searchParams.get('activeLogId');
			if (!value) {
				throw new Error(`No activeLogId in URL: ${target.url()}`);
			}
			return value.replace(/"/g, '');
		},

		openInNewTab: async (url) => {
			const tab = await page.context().newPage();
			await tab.goto(url);
			return tab;
		},
	};

	return audit;
}
