import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { getBodyMessage } from 'lib/logs/logBody';

import { auditEvent } from '../../../../AuditLogs/stories/__story_mockdata__/auditLogs';
import { panelRequests } from '../__story_mockdata__/panelResponses';

import { hasData, PANEL_LOAD, type PanelPlayArgs } from './args';

/** Rows a List page holds. */
const LIST_PAGE_SIZE = 25;

const listRowsOnPage = (listRows: number, page: number): number =>
	Math.max(0, Math.min(LIST_PAGE_SIZE, listRows - page * LIST_PAGE_SIZE));

/** The text of the row at `index`, which no timestamp is part of. */
export const listRowText = (args: PanelPlayArgs, index: number): string =>
	args.listSource === 'audit'
		? getBodyMessage(auditEvent(index, 'mixed', 0).data.body)
		: `log line ${index + 1}:`;

/**
 * The page's rows, its first log line and the request that fetched it. With no
 * total count the app offers Next after any full page, the last one included.
 */
export const expectListPage = async (
	root: HTMLElement,
	args: PanelPlayArgs,
	page: number,
): Promise<void> => {
	const { listRows } = args;
	const renderer = await within(root).findByTestId(
		'list-panel-renderer',
		{},
		PANEL_LOAD,
	);
	await waitFor(async () => {
		await expect(
			within(renderer).getByTestId('list-panel-page'),
		).toHaveTextContent(`Page ${page + 1}`);
		// Skeleton rows stand in while the next page loads.
		await expect(
			renderer.querySelectorAll(
				'tbody tr.ant-table-row:not([data-row-key^="skeleton"])',
			),
		).toHaveLength(listRowsOnPage(listRows, page));
	}, PANEL_LOAD);
	await expect(
		renderer.querySelector('tbody tr.ant-table-row'),
	).toHaveTextContent(listRowText(args, page * LIST_PAGE_SIZE));
	await expect(within(renderer).getByTestId('list-panel-next')).toHaveAttribute(
		'aria-disabled',
		String(listRowsOnPage(listRows, page) < LIST_PAGE_SIZE),
	);
	await expect(panelRequests().at(-1)).toMatchObject({
		offset: page * LIST_PAGE_SIZE,
		limit: LIST_PAGE_SIZE,
	});
};

/** Walks Next through every page that has rows, checking each one. */
export const walkListPages = async (
	root: HTMLElement,
	args: PanelPlayArgs,
): Promise<void> => {
	if (args.kind !== 'List' || !hasData(args)) {
		return;
	}

	for (let page = 1; listRowsOnPage(args.listRows, page) > 0; page++) {
		await userEvent.click(within(root).getByTestId('list-panel-next'));
		await expectListPage(root, args, page);
	}
};

/** Clicks the first audit row and waits for the drawer on it. */
export const openAuditLogDrawer = async (
	root: HTMLElement,
	args: PanelPlayArgs,
): Promise<void> => {
	if (args.kind !== 'List' || args.listSource !== 'audit' || !hasData(args)) {
		return;
	}

	await userEvent.click(
		within(within(root).getByTestId('list-panel-renderer')).getByText(
			listRowText(args, 0),
		),
	);
	await expect(
		await screen.findByTestId('log-detail-drawer', {}, PANEL_LOAD),
	).toHaveTextContent(listRowText(args, 0));
};
