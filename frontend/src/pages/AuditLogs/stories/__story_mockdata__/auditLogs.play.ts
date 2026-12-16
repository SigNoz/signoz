/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import type { AuditLogsArgs } from '../AuditLogs.stories.mocks';
import { auditEvent, auditLogId, auditRowFilter } from './auditLogs';

interface PlayContext {
	canvasElement: HTMLElement;
	args: AuditLogsArgs;
}

/** The page fetches before it renders a row, which outlasts the 1s default. */
const untilLoaded = { timeout: 15_000 };

const ROW_TEST_ID = {
	table: 'audit-logs-table-row',
	list: 'logs-list-row',
	raw: 'logs-raw-row',
} as const;

/** No event, a failed fetch or a loading page renders no row to open. */
const hasRows = (args: AuditLogsArgs): boolean =>
	args.dataState === 'loaded' && args.events >= 1;

const clickRow = async (args: AuditLogsArgs, index: number): Promise<void> => {
	const format =
		args.format === 'list' || args.format === 'raw' ? args.format : 'table';
	const row = await screen.findByTestId(
		`${ROW_TEST_ID[format]}-${auditLogId(index)}`,
		undefined,
		untilLoaded,
	);

	if (format === 'table') {
		// The table handles a click on its cells, not on the row.
		const { message } = auditEvent(index, args.outcomes, Date.now()).data.body;
		const cell = await within(row).findByText(
			new RegExp(message.slice(0, 20).replace(/[()]/g, '\\$&')),
		);
		await userEvent.click(cell);
		return;
	}

	await userEvent.click(row);
};

/** Opens the details drawer on the first event. */
export const openAuditLogDetails = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!hasRows(args)) {
		return;
	}

	await clickRow(args, 0);

	await expect(
		await screen.findByTestId('audit-log-detail-drawer', undefined, untilLoaded),
	).toBeVisible();
};

/** Opens the Edit columns drawer from the format options menu. */
export const openEditColumns = async ({ args }: PlayContext): Promise<void> => {
	if (args.format === 'list' || args.format === 'raw') {
		return;
	}

	await userEvent.click(
		await screen.findByTestId(
			'periscope-btn-format-options',
			undefined,
			untilLoaded,
		),
	);
	await screen.findByTestId('format-options-menu');
	await userEvent.click(await screen.findByTestId('periscope-btn-edit-columns'));

	const panel = await screen.findByTestId(
		'floating-panel',
		undefined,
		untilLoaded,
	);
	await expect(await within(panel).findByText('Edit columns')).toBeVisible();
};

interface ColumnFilterStep {
	field: string;
	/** Typed in Edit columns to find the field. */
	fieldSearch: string;
	/** Typed in the column filter to find the value. */
	valueSearch: string;
	value: string;
}

/** Whether any generated event matches `field in [value]`, through the handler's own filter. */
const matchesAnyEvent = (
	args: AuditLogsArgs,
	field: string,
	value: string,
): boolean => {
	const matches = auditRowFilter(`${field} in ['${value}']`);
	return Array.from({ length: args.events }, (_unused, index) =>
		auditEvent(index, args.outcomes, Date.now()),
	).some(matches);
};

/**
 * Adds the field's column when the column set lacks it, opens the column's
 * filter, searches, and keeps only `value`. With no event carrying `value`,
 * the page lands on its empty state.
 */
const filterByColumn =
	({ field, fieldSearch, valueSearch, value }: ColumnFilterStep) =>
	async (context: PlayContext): Promise<void> => {
		const { args } = context;
		if (args.format === 'list' || args.format === 'raw' || !hasRows(args)) {
			return;
		}

		const filterTestId = `column-filter-${field}`;
		await screen.findByTestId(
			`${ROW_TEST_ID.table}-${auditLogId(0)}`,
			undefined,
			untilLoaded,
		);

		if (!screen.queryByTestId(filterTestId)) {
			await openEditColumns(context);
			await userEvent.type(
				await screen.findByTestId('fields-selector-search-field'),
				fieldSearch,
			);
			await userEvent.click(
				await screen.findByTestId(
					`fields-selector-add-${field}`,
					undefined,
					untilLoaded,
				),
			);
			await userEvent.click(await screen.findByTestId('fields-selector-save'));
		}

		await userEvent.click(
			await screen.findByTestId(filterTestId, undefined, untilLoaded),
		);
		const popup = await screen.findByTestId(`${filterTestId}-popup`);

		if (args.filterValues !== 'loaded') {
			await waitFor(() => expect(popup).toBeVisible());
			return;
		}

		await userEvent.type(
			await within(popup).findByTestId(
				'checkbox-filter-search-field',
				undefined,
				untilLoaded,
			),
			valueSearch,
		);
		await userEvent.click(
			await within(popup).findByTestId(
				`checkbox-value-button-${value}`,
				undefined,
				untilLoaded,
			),
		);

		await waitFor(
			() =>
				expect(screen.getByTestId('query-where-clause-editor')).toHaveTextContent(
					new RegExp(`${field}.*${value}`),
				),
			untilLoaded,
		);

		if (!matchesAnyEvent(args, field, value)) {
			await expect(
				await screen.findByTestId('audit-logs-empty', undefined, untilLoaded),
			).toBeVisible();
			return;
		}

		await waitFor(
			() =>
				expect(
					within(popup).getByTestId(`checkbox-value-row-${value}`),
				).toHaveAttribute('data-state', 'checked'),
			untilLoaded,
		);
		await expect(screen.getByTestId(`${filterTestId}-slot`)).toHaveAttribute(
			'data-active',
			'true',
		);
		await waitFor(async () => {
			const rows = await screen.findAllByTestId(
				new RegExp(`^${ROW_TEST_ID.table}-`),
			);
			rows.forEach((row) => expect(row).toHaveTextContent(value));
		}, untilLoaded);
	};

/** Adds the Event Name column and keeps only `signoz.audit.create` from its header. */
export const filterEventNameColumn = filterByColumn({
	field: 'event_name',
	fieldSearch: 'event',
	valueSearch: 'create',
	value: 'signoz.audit.create',
});

/** Adds the email column and keeps only `alice@acme.com` from its header. */
export const filterEmailColumn = filterByColumn({
	field: 'signoz.principal.email',
	fieldSearch: 'email',
	valueSearch: 'alice',
	value: 'alice@acme.com',
});

/** Adds the resource kind column and keeps only `alert-rule` from its header. */
export const filterResourceKindColumn = filterByColumn({
	field: 'signoz.resource.kind',
	fieldSearch: 'resource',
	valueSearch: 'alert',
	value: 'alert-rule',
});
