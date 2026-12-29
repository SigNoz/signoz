import ROUTES from 'constants/routes';
import { buildRoutePath } from 'lib/router/buildRoutePath';
import { screen } from 'tests/test-utils';

import { renderAppLayout } from './testUtils';

describe('AppLayout bottom strip', () => {
	it('shows the strip on the panel editor', () => {
		renderAppLayout(
			{ isLoggedIn: true },
			buildRoutePath(ROUTES.DASHBOARD_PANEL_EDITOR, {
				dashboardId: 'dashboard-1',
				panelId: 'panel-1',
			}),
		);

		expect(screen.getByTestId('bottom-strip')).toBeVisible();
	});

	it.each([
		ROUTES.ONBOARDING,
		ROUTES.GET_STARTED_WITH_CLOUD,
		buildRoutePath(ROUTES.PUBLIC_DASHBOARD, { dashboardId: 'dashboard-1' }),
	])('keeps the strip off %s', (route) => {
		renderAppLayout({ isLoggedIn: true }, route);

		expect(screen.queryByTestId('bottom-strip')).not.toBeInTheDocument();
	});
});
