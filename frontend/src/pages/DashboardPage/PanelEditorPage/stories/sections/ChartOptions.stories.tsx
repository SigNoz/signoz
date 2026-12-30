import type { ComponentType } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import ROUTES from 'constants/routes';
import { renderAtRoute } from '@/storybook/renderAtRoute';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import { panelEditorMocks } from '../PanelEditorPage.stories.mocks';
import {
	addSecondaryAxis,
	addSecondaryAxisToArea,
	addSecondaryAxisToBars,
	addTooManyAxes,
	customizeQuery,
	editDefaultAppearance,
	editPrimaryAxis,
	editQueryOfStack,
	keepCustomizedQuery,
	keepSecondaryAxis,
	leaveEditedAxis,
	leaveLastPrimarySeries,
	listQueryAppearance,
	moveLegendRight,
	openAreaChartAppearance,
	openAxes,
	openChartAppearance,
	openFormatting,
	openHistogramBuckets,
	openLegend,
	openTextAppearance,
	openTimePreference,
	openTopListAppearance,
	openUnitPicker,
	pickDashedGradientWithPoints,
	pickMismatchedUnit,
	pickLogScale,
	shareUnitAcrossAxes,
	stackBars,
} from '../__story_mockdata__/chartOptions.play';
import { enterInvalidDisconnectThreshold } from '../__story_mockdata__/panelEditor.play';

import PanelEditorPage from '../../PanelEditorPage';

type PanelEditorArgs = PageStoryArgs<typeof panelEditorMocks>;

const pageStory = storyMocks(panelEditorMocks, { layout: 'app' });

/**
 * The panel editor's display options, one section open at a time: what each
 * panel kind lets a user tune about how its data is drawn, and the preview
 * following along.
 *
 * Route: `/dashboard/:dashboardId/panel/:panelId`.
 */
const meta = {
	title: 'Pages/Dashboards/Panel Editor/Chart Options',
	tags: ['authz', 'play'],
	component: PanelEditorPage as ComponentType<PanelEditorArgs>,
	render: renderAtRoute(ROUTES.DASHBOARD_PANEL_EDITOR, PanelEditorPage),
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<PanelEditorArgs>;

export default meta;

type Story = StoryObj<PanelEditorArgs>;

/** The time range the panel reads, open on its choices. */
export const TimePreferenceOpen: Story = {
	play: openTimePreference,
};

/** Formatting & Units: the unit and decimals the values are shown with. */
export const Formatting: Story = {
	play: openFormatting,
};

/** The unit picker, open on its categories. */
export const UnitPickerOpen: Story = {
	play: openUnitPicker,
};

/**
 * A unit from another category than the metric reports: the metric sends
 * `count`, the panel formats as bytes, and the Unit field flags the mismatch.
 */
export const UnitMismatchWarning: Story = {
	play: pickMismatchedUnit,
};

/** Axes: soft bounds for the y axis and its scale. */
export const Axes: Story = {
	play: openAxes,
};

/**
 * A secondary axis just added, its form in place of the config pane. It can't be
 * saved until it has a series.
 */
export const AxesSecondaryAxis: Story = {
	args: { panel: 'error-rate', errorRateQueries: 3 },
	play: addSecondaryAxis,
};

/** An area chart's secondary axis, which adds how its series are stacked. */
export const AxesSecondaryAxisArea: Story = {
	args: { panel: 'error-rate', errorRateQueries: 3 },
	play: addSecondaryAxisToArea,
};

/** A bar chart's secondary axis: overlapping or stacked bars, and no line look. */
export const AxesSecondaryAxisBar: Story = {
	args: { panel: 'error-rate', errorRateQueries: 3 },
	play: addSecondaryAxisToBars,
};

/** A saved secondary axis: each axis of the panel is a card. */
export const AxesList: Story = {
	args: { panel: 'error-rate', errorRateQueries: 3 },
	play: keepSecondaryAxis,
};

/** Two axes in one unit without labels, which asks for labels. */
export const AxesSameUnitHint: Story = {
	args: { panel: 'error-rate', errorRateQueries: 3 },
	play: shareUnitAcrossAxes,
};

/** More axes than the plot has room for. */
export const AxesTooManyHint: Story = {
	args: { panel: 'error-rate', errorRateQueries: 5 },
	play: addTooManyAxes,
};

/** The primary axis is down to its last series, so no axis can be added; the button says why. */
export const AxesLastPrimarySeries: Story = {
	args: { panel: 'error-rate', errorRateQueries: 2 },
	play: leaveLastPrimarySeries,
};

/** The primary axis opened from its card, in the same form. */
export const AxesPrimaryAxis: Story = {
	args: { panel: 'error-rate', errorRateQueries: 3 },
	play: editPrimaryAxis,
};

/** Going back from an edited axis without saving asks before dropping the edits. */
export const AxesDiscardPrompt: Story = {
	args: { panel: 'error-rate', errorRateQueries: 3 },
	play: leaveEditedAxis,
};

/** The y axis on a log scale, which the preview redraws with. */
export const AxesLogScale: Story = {
	play: pickLogScale,
};

/** Legend: its position, and a color per series the query returned. */
export const Legend: Story = {
	play: openLegend,
};

/** The legend moved to the right of the preview. */
export const LegendRight: Story = {
	play: moveLegendRight,
};

/** Chart appearance: line style, interpolation, fill and points. */
export const ChartAppearance: Story = {
	play: openChartAppearance,
};

/** Disconnect-values in threshold mode, with an invalid duration showing the inline error. */
export const ChartAppearanceDisconnectThreshold: Story = {
	play: enterInvalidDisconnectThreshold,
};

/** Dashed lines under a gradient fill, with the points drawn. */
export const ChartAppearanceDashedGradient: Story = {
	play: pickDashedGradientWithPoints,
};

/** Several queries: each with its own look, then the default the rest use. */
export const ChartAppearanceByQuery: Story = {
	args: { panel: 'error-rate', errorRateQueries: 3 },
	play: keepCustomizedQuery,
};

/** The look every query draws with until it is given its own. */
export const ChartAppearanceDefault: Story = {
	args: { panel: 'error-rate', errorRateQueries: 3 },
	play: editDefaultAppearance,
};

/** One query's own appearance, where what it doesn't set follows the panel. */
export const ChartAppearanceOneQuery: Story = {
	args: { panel: 'error-rate', errorRateQueries: 3 },
	play: customizeQuery,
};

/** More queries than the list shows at first. */
export const ChartAppearanceManyQueries: Story = {
	args: { panel: 'error-rate', errorRateQueries: 7 },
	play: listQueryAppearance,
};

/** A query of a stacked area chart, whose curve and gaps the whole stack shares. */
export const ChartAppearanceStackedQuery: Story = {
	args: { panel: 'error-rate', errorRateQueries: 3 },
	play: editQueryOfStack,
};

/** An area chart's appearance, which adds the fill opacity. */
export const AreaChartAppearance: Story = {
	args: { panel: 'new', newPanelKind: 'area-chart' },
	play: openAreaChartAppearance,
};

/** A bar chart with its series stacked on each other. */
export const BarStacked: Story = {
	args: { panel: 'errors-by-status' },
	play: stackBars,
};

/** A table's formatting: a unit per value column. */
export const TableColumnUnits: Story = {
	args: { panel: 'top-endpoints' },
	play: openFormatting,
};

/** A pie chart's legend, colored per slice. */
export const PieLegend: Story = {
	args: { panel: 'traffic-share' },
	play: openLegend,
};

/** A histogram's buckets: how many, how wide, and whether queries merge. */
export const HistogramBuckets: Story = {
	args: { panel: 'new', newPanelKind: 'histogram' },
	play: openHistogramBuckets,
};

/** A text panel's appearance: alignment and background. */
export const TextAppearance: Story = {
	args: { panel: 'new', newPanelKind: 'text' },
	play: openTextAppearance,
};

/** A top list's appearance: rank, share of total and bar colour. */
export const TopListAppearance: Story = {
	args: { panel: 'new', newPanelKind: 'top-list' },
	play: openTopListAppearance,
};
