import { expect, userEvent, waitFor, within } from 'storybook/test';

import { serviceAt } from '../__story_mockdata__/panelResponses';

import { hasData, PANEL_LOAD, type PanelPlayArgs } from './args';

/** The second series, so narrowing to it leaves one of several. */
const SEARCH_TERM = serviceAt(1);

const narrows = (args: PanelPlayArgs): boolean =>
	hasData(args) && args.series >= 2;

/** Filters the right legend of a line chart down to one series by name. */
export const filterLegend = async (
	root: HTMLElement,
	args: PanelPlayArgs,
): Promise<void> => {
	const lineChart = ['TimeSeries', 'Bar', 'Area'].includes(args.kind);
	if (!lineChart || args.legend !== 'right' || !narrows(args)) {
		return;
	}

	const search = await within(root).findByTestId(
		'legend-search-input',
		{},
		PANEL_LOAD,
	);
	await userEvent.type(search, SEARCH_TERM);
	await waitFor(async () => {
		const rows = root.querySelectorAll('[data-legend-item-id]');
		await expect(rows).toHaveLength(1);
		await expect(rows[0]).toHaveTextContent(SEARCH_TERM);
	}, PANEL_LOAD);
	await expect(within(root).getByTestId('legend-status')).toHaveTextContent(
		`Showing 1 of ${args.series}`,
	);
};

const tableRows = (root: HTMLElement): NodeListOf<Element> =>
	root.querySelectorAll(
		'[data-testid="table-panel-renderer"] tbody tr.ant-table-row',
	);

/** Opens the Table's header search, narrows it to one service, then clears it. */
export const searchTable = async (
	root: HTMLElement,
	args: PanelPlayArgs,
): Promise<void> => {
	if (args.kind !== 'Table' || !narrows(args)) {
		return;
	}

	await userEvent.click(
		await within(root).findByTestId(
			'panel-header-search-trigger',
			{},
			PANEL_LOAD,
		),
	);
	await userEvent.type(
		await within(root).findByTestId('panel-header-search-input-field'),
		SEARCH_TERM,
	);
	await waitFor(async () => {
		await expect(tableRows(root)).toHaveLength(1);
		await expect(tableRows(root)[0]).toHaveTextContent(SEARCH_TERM);
	}, PANEL_LOAD);

	await userEvent.click(within(root).getByTestId('panel-header-search-clear'));
	await waitFor(
		async () => expect(tableRows(root)).toHaveLength(args.series),
		PANEL_LOAD,
	);
};

/**
 * Clicks the first value cell of the first row and reads the actions menu it opens.
 * The first, since the story's second query is a bare envelope the panel's own
 * query drops, as a real dashboard wraps several queries in one composite query.
 */
export const openTableActions = async (
	root: HTMLElement,
	args: PanelPlayArgs,
): Promise<void> => {
	if (args.kind !== 'Table' || !hasData(args)) {
		return;
	}
	await waitFor(
		async () => expect(tableRows(root).length).toBeGreaterThan(0),
		PANEL_LOAD,
	);
	const cell = tableRows(root)[0].querySelectorAll('td')[1];
	// A plain click lands at 0,0; the menu opens where the pointer is.
	const rect = cell.getBoundingClientRect();
	await userEvent.pointer({
		keys: '[MouseLeft]',
		target: cell,
		coords: {
			clientX: rect.left + rect.width / 2,
			clientY: rect.top + rect.height / 2,
		},
	});

	const menu = await within(document.body).findByTestId(
		'panel-action-menu',
		{},
		PANEL_LOAD,
	);
	await expect(within(menu).getByTestId('drilldown-view-logs')).toBeVisible();
	await expect(within(menu).getByTestId('drilldown-breakout')).toBeVisible();
};
