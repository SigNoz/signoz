/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, userEvent, waitFor, within } from 'storybook/test';

import { getToastText } from '@/storybook/play/toastText';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import type { mcpServerMocks } from '../McpServer.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: PageStoryArgs<typeof mcpServerMocks>;
}

/** The workspace URL waits for both the global config and the workspace hosts. */
const untilLoaded = { timeout: 15_000 };

function withSetup(
	play: (canvas: ReturnType<typeof within>) => Promise<void>,
): (context: PlayContext) => Promise<void> {
	return async ({ canvasElement, args }): Promise<void> => {
		const canvas = within(canvasElement);
		if (!args.mcpEnabled) {
			const fallback = await canvas.findByTestId(
				'mcp-no-endpoint',
				undefined,
				untilLoaded,
			);
			await expect(fallback).toHaveTextContent('View MCP Server docs');
			return;
		}

		await canvas.findByTestId('mcp-instance-url', undefined, untilLoaded);
		await play(canvas);
	};
}

export const showAntigravity = withSetup(async (canvas) => {
	await userEvent.click(canvas.getByTestId('mcp-clients-item-antigravity'));
	const config = await canvas.findByTestId('mcp-client-snippet-antigravity');
	await expect(config).toHaveTextContent('"serverUrl"');
});

export const showGrokBuild = withSetup(async (canvas) => {
	await userEvent.click(canvas.getByTestId('mcp-clients-item-grok-build'));
	await canvas.findByTestId('mcp-client-snippet-grok-build');
	await expect(canvas.getByTestId('mcp-install-grok-build')).toBeVisible();
});

export const copyClientConfig = withSetup(async (canvas) => {
	await userEvent.click(canvas.getByTestId('mcp-copy-claude-code'));
	await waitFor(() =>
		expect(getToastText('Snippet copied to clipboard')).toBeVisible(),
	);
});

export const copyWorkspaceUrl = withSetup(async (canvas) => {
	await userEvent.click(canvas.getByTestId('mcp-copy-workspace-url'));
	await waitFor(() =>
		expect(getToastText('Workspace URL copied to clipboard')).toBeVisible(),
	);
});
