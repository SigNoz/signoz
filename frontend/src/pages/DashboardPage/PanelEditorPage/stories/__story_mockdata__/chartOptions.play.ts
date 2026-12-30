/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import type { PanelKind } from '../../../DashboardContainer/Panels/types/panelKind';
import {
	ADD_AXIS_BLOCKED_HINT,
	MAX_READABLE_AXES,
	SAME_UNIT_LABEL_HINT,
	TOO_MANY_AXES_HINT,
} from '../../../DashboardContainer/PanelEditor/ConfigPane/sections/AxesSection/options';
import {
	canAddAxes,
	expandSection,
	hasSecondaryAxes,
	listsQueryAppearance,
	openConfigSelect,
	pickSegment,
	type PanelEditorArgs,
} from '../PanelEditorPage.stories.mocks';

interface PanelEditorPlayContext {
	args: PanelEditorArgs;
}

export const openTimePreference = async (): Promise<void> => {
	await openConfigSelect('panel-editor-v2-time-preference');
	await screen.findByRole('listbox');
};

export const openFormatting = async (): Promise<void> => {
	await expandSection('Formatting & Units');
	await screen.findByTestId('panel-editor-v2-decimals');
};

export const openUnitPicker = async (): Promise<void> => {
	await openFormatting();
	await userEvent.click(await screen.findByTestId('panel-editor-v2-unit'));
	await screen.findByRole('listbox');
};

export const pickMismatchedUnit = async (): Promise<void> => {
	await openUnitPicker();
	await userEvent.type(
		await screen.findByTestId('panel-editor-v2-unit-search'),
		'bytes',
	);
	await userEvent.click(
		await screen.findByTestId('panel-editor-v2-unit-item-By'),
	);
	await waitFor(() => expect(screen.getByLabelText('warning')).toBeVisible());
};

export const openAxes = async ({
	args,
}: PanelEditorPlayContext): Promise<void> => {
	if (!hasSecondaryAxes(args)) {
		return;
	}
	await expandSection('Axes');
	await screen.findByTestId('panel-editor-v2-log-scale');
};

export const addSecondaryAxis = async ({
	args,
}: PanelEditorPlayContext): Promise<void> => {
	if (!canAddAxes(args, 1)) {
		return;
	}
	await expandSection('Axes');
	await userEvent.click(await screen.findByTestId('panel-editor-v2-add-axis'));
	await screen.findByTestId('axis-pane');
	await expect(screen.getByTestId('axis-pane-save')).toHaveAttribute(
		'aria-disabled',
		'true',
	);
	await expect(screen.getByTestId('panel-editor-v2-save')).toHaveAttribute(
		'aria-disabled',
		'true',
	);
};

const switchPanelKind = async (kind: PanelKind): Promise<void> => {
	await userEvent.click(
		await screen.findByTestId(
			'panel-editor-v2-type-switcher',
			{},
			{ timeout: 10_000 },
		),
	);
	await userEvent.click(await screen.findByTestId(`panel-type-${kind}`));
	await waitFor(() =>
		expect(screen.queryByTestId('panel-type-switcher-drawer')).toBeNull(),
	);
};

export const addSecondaryAxisToArea = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!canAddAxes(context.args, 1)) {
		return;
	}
	await switchPanelKind('signoz/AreaChartPanel');
	await addSecondaryAxis(context);
};

export const addSecondaryAxisToBars = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!canAddAxes(context.args, 1)) {
		return;
	}
	await switchPanelKind('signoz/BarChartPanel');
	await addSecondaryAxis(context);
};

/** Puts the first series offered on the open axis, which can't be saved without one. */
export const saveAxisWithSeries = async (): Promise<void> => {
	await userEvent.click(
		within(screen.getByTestId('axis-pane')).getByTestId(
			/^secondary-axis-\d+-series$/,
		),
	);
	await userEvent.click((await screen.findAllByRole('option'))[0]);
	await userEvent.keyboard('{Escape}');
	await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
	await userEvent.click(screen.getByTestId('axis-pane-save'));
	await waitFor(() => expect(screen.queryByTestId('axis-pane')).toBeNull());
	await screen.findByTestId('primary-axis-view-0');
};

export const keepSecondaryAxis = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!canAddAxes(context.args, 1)) {
		return;
	}
	await addSecondaryAxis(context);
	await saveAxisWithSeries();
};

/** The primary axis is a card once a secondary axis is kept. */
export const editPrimaryAxis = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!canAddAxes(context.args, 1)) {
		return;
	}
	await keepSecondaryAxis(context);
	await userEvent.click(screen.getByTestId('primary-axis-edit-0'));
	await waitFor(() =>
		expect(screen.getByTestId('axis-pane-title')).toHaveTextContent(
			'Primary axis',
		),
	);
};

const pickUnit = async (testId: string, unit: string): Promise<void> => {
	await userEvent.click(await screen.findByTestId(testId));
	await userEvent.type(await screen.findByTestId(`${testId}-search`), 'bytes');
	await userEvent.click(await screen.findByTestId(`${testId}-item-${unit}`));
};

export const shareUnitAcrossAxes = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!canAddAxes(context.args, 1)) {
		return;
	}
	await openFormatting();
	await pickUnit('panel-editor-v2-unit', 'By');
	await addSecondaryAxis(context);
	await pickUnit('secondary-axis-0-unit', 'By');
	await saveAxisWithSeries();
	await screen.findByText(SAME_UNIT_LABEL_HINT);
};

export const addTooManyAxes = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!canAddAxes(context.args, MAX_READABLE_AXES)) {
		return;
	}
	for (let count = 0; count < MAX_READABLE_AXES; count += 1) {
		await keepSecondaryAxis(context);
	}
	await screen.findByText(TOO_MANY_AXES_HINT);
};

/** Axes take the panel's series until the primary axis is down to its last one. */
export const leaveLastPrimarySeries = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	const { args } = context;
	if (!canAddAxes(args, 1)) {
		return;
	}
	for (let count = 1; count < args.errorRateQueries; count += 1) {
		await keepSecondaryAxis(context);
	}
	const add = screen.getByTestId('panel-editor-v2-add-axis');
	await expect(add).toHaveAttribute('aria-disabled', 'true');
	await userEvent.hover(add);
	await screen.findAllByText(ADD_AXIS_BLOCKED_HINT);
};

export const leaveEditedAxis = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!canAddAxes(context.args, 1)) {
		return;
	}
	await addSecondaryAxis(context);
	await userEvent.click(screen.getByTestId('secondary-axis-0-side-button-left'));
	await userEvent.click(screen.getByTestId('axis-pane-back'));
	const prompt = await screen.findByTestId('axis-pane-discard-prompt');
	await waitFor(() => expect(prompt).toBeVisible());
};

export const pickLogScale = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!hasSecondaryAxes(context.args)) {
		return;
	}
	await openAxes(context);
	await pickSegment('panel-editor-v2-log-scale', 'log');
};

export const openLegend = async (): Promise<void> => {
	await expandSection('Legend');
	await screen.findByTestId('panel-editor-v2-legend-position');
};

export const moveLegendRight = async (): Promise<void> => {
	await openLegend();
	await pickSegment('panel-editor-v2-legend-position', 'right');
};

/** With several queries the panel's own fields are behind the "All queries" row. */
export const openChartAppearance = async ({
	args,
}: PanelEditorPlayContext): Promise<void> => {
	await expandSection('Chart appearance');
	if (listsQueryAppearance(args)) {
		await userEvent.click(
			await screen.findByTestId('all-queries-appearance-edit'),
		);
		await screen.findByTestId('all-queries-appearance-pane');
	}
	await screen.findByTestId('panel-editor-v2-line-style');
};

export const pickDashedGradientWithPoints = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	await openChartAppearance(context);
	await pickSegment('panel-editor-v2-line-style', 'dashed');
	await pickSegment('panel-editor-v2-fill-mode', 'gradient');
	const points = screen.getByTestId('panel-editor-v2-show-points');

	await userEvent.click(points);
	await waitFor(() => expect(points).toHaveAttribute('aria-checked', 'true'));
};

export const openAreaChartAppearance = async (): Promise<void> => {
	await expandSection('Chart appearance');
	await screen.findByTestId('panel-editor-v2-fill-opacity');
};

export const listQueryAppearance = async ({
	args,
}: PanelEditorPlayContext): Promise<void> => {
	if (!listsQueryAppearance(args)) {
		return;
	}
	await expandSection('Chart appearance');
	await screen.findByTestId('query-appearance-list');
};

/** The look all queries share drawn dashed, its pane still open. */
export const editAllQueries = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!listsQueryAppearance(context.args)) {
		return;
	}
	await openChartAppearance(context);
	await pickSegment('panel-editor-v2-line-style', 'dashed');
	await expect(screen.getByTestId('panel-editor-v2-save')).toHaveAttribute(
		'aria-disabled',
		'true',
	);
};

const editQueryAppearance = async (columnKey: string): Promise<void> => {
	await userEvent.click(
		screen.getByTestId(`query-appearance-edit-${columnKey}`),
	);
	await screen.findByTestId('query-appearance-pane');
};

const paneTiles = (testId: string, value: string): HTMLElement =>
	within(
		within(screen.getByTestId('query-appearance-pane')).getByTestId(
			`${testId}-${value}`,
		),
	).getByRole('radio');

/** Query A drawn dashed over a gradient, its pane still open. */
export const customizeQuery = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!listsQueryAppearance(context.args)) {
		return;
	}
	await listQueryAppearance(context);
	await editQueryAppearance('A');
	await userEvent.click(paneTiles('panel-editor-v2-line-style', 'dashed'));
	await userEvent.click(paneTiles('panel-editor-v2-fill-mode', 'gradient'));
	await screen.findByTestId('query-appearance-reset-all');
};

export const keepCustomizedQuery = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!listsQueryAppearance(context.args)) {
		return;
	}
	await customizeQuery(context);
	await userEvent.click(screen.getByTestId('query-appearance-pane-save'));
	await waitFor(() =>
		expect(screen.getByTestId('query-appearance-summary-A')).toHaveTextContent(
			'Dashed · Gradient fill',
		),
	);
};

export const editQueryOfStack = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!listsQueryAppearance(context.args)) {
		return;
	}
	await switchPanelKind('signoz/AreaChartPanel');
	await listQueryAppearance(context);
	await editQueryAppearance('A');
	await expect(
		paneTiles('panel-editor-v2-line-interpolation', 'linear'),
	).toBeDisabled();
	screen
		.getAllByTestId('query-appearance-edit-panel')[0]
		.scrollIntoView({ block: 'center' });
};

export const stackBars = async (): Promise<void> => {
	await expandSection('Visualization');
	await pickSegment('panel-editor-v2-stacked-bar-chart', 'stacked');
};

export const openHistogramBuckets = async (): Promise<void> => {
	await expandSection('Buckets');
	await screen.findByTestId('panel-editor-v2-bucket-count');
};

export const openTextAppearance = async (): Promise<void> => {
	await expandSection('Panel appearance');
	await screen.findByTestId('text-layout-align');
};

export const openTopListAppearance = async (): Promise<void> => {
	await expandSection('Appearance');
	await screen.findByTestId('panel-editor-v2-show-rank');
	await screen.findByTestId('panel-editor-v2-bar-color');
};
