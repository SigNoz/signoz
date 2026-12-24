import { expect, waitFor, within } from 'storybook/test';
import type uPlot from 'uplot';

import { hasData, PANEL_LOAD, type PanelPlayArgs } from './args';
import { findPlot } from './plot';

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
	const drawn = await waitFor((): uPlot => {
		const plot = findPlot(root);
		if (!plot) {
			throw new Error('The plot has not been drawn yet');
		}
		return plot;
	}, PANEL_LOAD);
	const [marker] = await within(drawn.over).findAllByTestId(
		'overlay-point',
		{},
		PANEL_LOAD,
	);
	const [badge] = within(marker).getAllByTestId('overlay-badge');
	const rect = badge.getBoundingClientRect();
	const init = {
		bubbles: true,
		clientX: rect.left + rect.width / 2,
		clientY: rect.top + rect.height / 2,
	};
	drawn.over.dispatchEvent(new MouseEvent('mouseenter', init));
	drawn.over.dispatchEvent(new MouseEvent('mousemove', init));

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
