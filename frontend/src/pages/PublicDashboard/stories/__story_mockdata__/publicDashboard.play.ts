/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { screen, userEvent } from 'storybook/test';

import type { PublicDashboardArgs } from '../PublicDashboard.stories.mocks';

/** The viewer fetches the dashboard before it renders its header. */
const untilLoaded = { timeout: 15_000 };

/** Only the v2 viewer has the menu, and only while viewers may change the window. */
export const openAutoRefreshMenu = async ({
	args,
}: {
	args: PublicDashboardArgs;
}): Promise<void> => {
	if (args.unpublished || args.schema === 'v1' || !args.timeRange) {
		return;
	}

	await userEvent.click(
		await screen.findByTestId(
			'public-dashboard-auto-refresh',
			undefined,
			untilLoaded,
		),
	);
	await screen.findByText('Refresh Interval', undefined, untilLoaded);
};
