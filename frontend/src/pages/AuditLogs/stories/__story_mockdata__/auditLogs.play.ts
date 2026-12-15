/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, within } from 'storybook/test';

import type { AuditLogsArgs } from '../AuditLogs.stories.mocks';
import { auditEvent, auditLogId } from './auditLogs';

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
