import { TooltipProvider } from '@signozhq/ui/tooltip';
import { FeatureKeys } from 'constants/features';
import ROUTES from 'constants/routes';
import {
	featureFlagsWith,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { OVERALL_STATUS_HINT } from 'container/AlertHistory/constants';

import TabsAndFilters from '../TabsAndFilters';

const renderTabs = (isFlagOn: boolean): void => {
	render(
		<TooltipProvider delay={0}>
			<TabsAndFilters />
		</TooltipProvider>,
		undefined,
		{
			initialRoute: `${ROUTES.ALERT_HISTORY}?ruleId=1`,
			appContextOverrides: {
				featureFlags: featureFlagsWith(
					FeatureKeys.USE_NOTIFICATION_TEMPLATE,
					isFlagOn,
				),
			},
		},
	);
};

describe('TabsAndFilters Overall Status hint', () => {
	it('explains when the overall status fires and resolves with the flag on', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderTabs(true);

		await user.hover(screen.getByTestId('timeline-overall-status-hint'));

		await expect(
			screen.findByText(OVERALL_STATUS_HINT),
		).resolves.toBeInTheDocument();
	});

	it('shows the plain tab label with the flag off', () => {
		renderTabs(false);

		expect(
			screen.queryByTestId('timeline-overall-status-hint'),
		).not.toBeInTheDocument();
		expect(screen.getByTestId('timeline-tab-overall-status')).toHaveTextContent(
			/^Overall Status$/,
		);
	});
});
