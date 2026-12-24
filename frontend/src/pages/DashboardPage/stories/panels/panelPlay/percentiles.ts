import { expect, waitFor, within } from 'storybook/test';

import { hasData, PANEL_LOAD, type PanelPlayArgs } from './args';
import { waitForAnyPlot } from './plot';
import { hoverPlot } from './tooltips';

/**
 * Hovers the first percentile marker's top badge and reads its card: one line per
 * percentile on that spot, with its estimate.
 */
export const expectPercentileTooltip = async (
	root: HTMLElement,
	args: PanelPlayArgs,
): Promise<void> => {
	if (
		args.kind !== 'Distribution' ||
		!args.percentiles ||
		args.bucketSource === 'no field' ||
		!hasData(args)
	) {
		return;
	}
	const drawn = await waitForAnyPlot(root);
	const [marker] = await within(drawn.over).findAllByTestId(
		'overlay-point',
		{},
		PANEL_LOAD,
	);
	const [badge] = within(marker).getAllByTestId('overlay-badge');
	const rect = badge.getBoundingClientRect();
	const plotRect = drawn.over.getBoundingClientRect();
	hoverPlot(
		drawn,
		(rect.left + rect.width / 2 - plotRect.left) / plotRect.width,
		(rect.top + rect.height / 2 - plotRect.top) / plotRect.height,
	);

	const tooltip = await within(document.body).findByTestId(
		'distribution-tooltip',
		{},
		PANEL_LOAD,
	);
	await waitFor(async () => {
		await expect(marker).toHaveAttribute('data-hovered', 'true');
		await expect(
			within(tooltip).getAllByTestId('chart-tooltip-row')[0],
		).toHaveTextContent(/^p\d+(\.\d+)?[≈>]/);
	}, PANEL_LOAD);
};
