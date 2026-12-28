import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import {
	TABLE_THRESHOLD_VALUE,
	THRESHOLD_COLOR,
} from '../__story_mockdata__/constants';
import { serviceAt, TABLE_VALUES } from '../__story_mockdata__/panelResponses';

import { hasData, PANEL_LOAD, type PanelPlayArgs } from './args';

/** Rows ranked highest first; rank and share only when toggled; rows above the threshold recoloured. */
export const expectTopList = async (
	root: HTMLElement,
	args: PanelPlayArgs,
): Promise<void> => {
	const list = await within(root).findByTestId('top-list', {}, PANEL_LOAD);
	await waitFor(
		() =>
			expect(within(list).getAllByTestId('top-list-row')).toHaveLength(
				args.series,
			),
		PANEL_LOAD,
	);

	const rows = within(list).getAllByTestId('top-list-row');
	const values = TABLE_VALUES(args.series);
	for (const [index, row] of rows.entries()) {
		const cells = within(row);
		await expect(cells.getByTestId('top-list-row-label')).toHaveTextContent(
			serviceAt(index),
		);
		await expect(Boolean(cells.queryByTestId('top-list-row-rank'))).toBe(
			args.showRank,
		);
		await expect(Boolean(cells.queryByTestId('top-list-row-share'))).toBe(
			args.showShare,
		);
		const fill = cells
			.getByTestId('top-list-row-fill')
			.style.getPropertyValue('--fill-color');
		await expect(fill.toLowerCase() === THRESHOLD_COLOR).toBe(
			args.thresholds && values[index] > TABLE_THRESHOLD_VALUE,
		);
	}
};

/** A click on the top row pins its tooltip, with the actions docked under it. */
export const pinTopListRow = async (
	root: HTMLElement,
	args: PanelPlayArgs,
): Promise<void> => {
	if (args.kind !== 'TopList' || !hasData(args)) {
		return;
	}
	const [row] = within(root).getAllByTestId('top-list-row');
	const { left, top, width, height } = row.getBoundingClientRect();
	// The tooltip opens at the pointer, which a plain click leaves at the page's corner.
	await userEvent.pointer({
		keys: '[MouseLeft]',
		target: row,
		coords: { clientX: left + width / 3, clientY: top + height / 2 },
	});
	await waitFor(
		() =>
			expect(screen.getByTestId('top-list-tooltip')).toHaveAttribute(
				'data-pinned',
				'true',
			),
		PANEL_LOAD,
	);
	await screen.findByTestId('drilldown-breakout', {}, PANEL_LOAD);
};

/** Shares of a value that does not add up across rows are flagged in the panel header. */
export const expectsTopListWarning = (args: PanelPlayArgs): boolean =>
	args.kind === 'TopList' && args.showShare && args.topListAggregation === 'p99';
