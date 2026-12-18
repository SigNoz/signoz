/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import {
	addThreshold,
	hasSecondaryAxes,
	openConfigSelect,
	openLinkDialog,
	type PanelEditorArgs,
} from '../PanelEditorPage.stories.mocks';
import { addSecondaryAxis } from './chartOptions.play';

interface PanelEditorPlayContext {
	args: PanelEditorArgs;
}

export const addLabelThreshold = async (): Promise<void> => {
	await addThreshold();
	await screen.findByTestId('threshold-value-0');
};

export const openThresholdColor = async (): Promise<void> => {
	await addLabelThreshold();
	await userEvent.click(screen.getByTestId('threshold-color-0-custom'));
	await waitFor(() =>
		expect(
			document.querySelector('.ant-color-picker-inner-content'),
		).toBeVisible(),
	);
};

export const addNumberThreshold = async (): Promise<void> => {
	await addThreshold('panel-editor-v2-add-comparison-threshold');
	await screen.findByTestId('comparison-threshold-operator-0');
};

export const addTableThreshold = async (): Promise<void> => {
	await addThreshold('panel-editor-v2-add-table-threshold');
	await screen.findByTestId('table-threshold-column-0');
};

/** The axis picker shows once the panel has a secondary axis to offer. */
export const pickSecondaryThresholdAxis = async (
	context: PanelEditorPlayContext,
): Promise<void> => {
	if (!hasSecondaryAxes(context.args)) {
		return;
	}
	await addSecondaryAxis(context);
	await userEvent.click(screen.getByTestId('secondary-axis-save-0'));
	await waitFor(() =>
		expect(screen.queryByTestId('secondary-axis-dialog')).toBeNull(),
	);
	await addLabelThreshold();
	await openConfigSelect('threshold-axis-0');
	await userEvent.click(
		await screen.findByRole('option', { name: 'Secondary axis 1' }),
	);
	await waitFor(() =>
		expect(
			within(screen.getByTestId('threshold-axis-0')).getByTitle(
				'Secondary axis 1',
			),
		).toBeVisible(),
	);
};

export const openEmptyLinkDialog = async (): Promise<void> => {
	await openLinkDialog();
};

export const offerLinkVariables = async (): Promise<void> => {
	await openLinkDialog();
	await userEvent.click(screen.getByTestId('context-link-url'));
	await screen.findByTestId('context-link-variable-service');
};

export const enterLinkParams = async (): Promise<void> => {
	await openLinkDialog();
	await userEvent.type(
		screen.getByTestId('context-link-label'),
		'Open service traces',
	);
	await userEvent.click(screen.getByTestId('context-link-url'));
	await userEvent.paste(
		'/traces-explorer?service={{service}}&env={{environment}}',
	);
	// Leaving the URL closes the variables list that covers the rows.
	await userEvent.click(screen.getByTestId('context-link-label'));
	await screen.findByTestId('context-link-param-key-1');
};

export const enterInvalidLinkUrl = async (): Promise<void> => {
	await openLinkDialog();
	await userEvent.click(screen.getByTestId('context-link-url'));
	await userEvent.paste('traces for {{service}}');
	await screen.findByTestId('context-link-url-error');
};

export const saveLink = async (): Promise<void> => {
	await enterLinkParams();
	await userEvent.click(screen.getByTestId('context-link-save'));
	await waitFor(() =>
		expect(screen.queryByTestId('context-link-dialog')).toBeNull(),
	);
	await screen.findByTestId('context-link-item-0');
};
