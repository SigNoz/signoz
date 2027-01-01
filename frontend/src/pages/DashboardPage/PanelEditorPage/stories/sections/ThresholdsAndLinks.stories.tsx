import type { ComponentType } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import ROUTES from 'constants/routes';
import { renderAtRoute } from '@/storybook/renderAtRoute';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import { panelEditorMocks } from '../PanelEditorPage.stories.mocks';
import {
	addLabelThreshold,
	addNumberThreshold,
	addTableThreshold,
	enterInvalidLinkUrl,
	enterLinkParams,
	offerLinkVariables,
	openEmptyLinkDialog,
	openThresholdColor,
	pickSecondaryThresholdAxis,
	saveLink,
} from '../__story_mockdata__/thresholdsAndLinks.play';

import PanelEditorPage from '../../PanelEditorPage';

type PanelEditorArgs = PageStoryArgs<typeof panelEditorMocks>;

const pageStory = storyMocks(panelEditorMocks, { layout: 'app' });

/**
 * The panel editor's Thresholds and Context Links sections. A threshold row
 * takes the shape of its panel kind: a labelled line on a chart, a comparison
 * on a number, a column rule on a table. A context link opens a dialog whose
 * URL can carry the dashboard's variables.
 *
 * Route: `/dashboard/:dashboardId/panel/:panelId`.
 */
const meta = {
	title: 'Pages/Dashboards/Panel Editor/Thresholds and Links',
	tags: ['authz', 'play'],
	component: PanelEditorPage as ComponentType<PanelEditorArgs>,
	render: renderAtRoute(ROUTES.DASHBOARD_PANEL_EDITOR, PanelEditorPage),
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<PanelEditorArgs>;

export default meta;

type Story = StoryObj<PanelEditorArgs>;

/** A time series threshold: a value, a color and a label drawn on the chart. */
export const Threshold: Story = {
	play: addLabelThreshold,
};

/** The threshold's custom color picker, open beside the preset swatches. */
export const ThresholdColorOpen: Story = {
	play: openThresholdColor,
};

/** A threshold placed on a secondary axis, picked from the axes the panel draws. */
export const ThresholdSecondaryAxis: Story = {
	args: { panel: 'error-rate', errorRateQueries: 3 },
	play: pickSecondaryThresholdAxis,
};

/** A number panel's threshold, which compares the value and recolors it. */
export const NumberThreshold: Story = {
	args: { panel: 'p99-latency' },
	play: addNumberThreshold,
};

/** A table's threshold, which picks the column it colors. */
export const TableThreshold: Story = {
	args: { panel: 'top-endpoints' },
	play: addTableThreshold,
};

/** The add-link dialog, empty, with Save waiting for a URL. */
export const ContextLinkDialog: Story = {
	play: openEmptyLinkDialog,
};

/** The URL field focused, offering the variables it can interpolate. */
export const ContextLinkVariables: Story = {
	play: offerLinkVariables,
};

/** A URL with query parameters, split into rows that can be edited one by one. */
export const ContextLinkParams: Story = {
	play: enterLinkParams,
};

/** A URL the link cannot open, which the field flags and Save refuses. */
export const ContextLinkInvalidUrl: Story = {
	play: enterInvalidLinkUrl,
};

/** A saved link, listed in the section with its edit and remove actions. */
export const ContextLinkSaved: Story = {
	play: saveLink,
};
