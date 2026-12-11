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

		expect(screen.getByTestId('bottom-strip')).toBeInTheDocument();
	});

	it('keeps the strip off the other full-screen routes', () => {
		renderAppLayout({ isLoggedIn: true }, ROUTES.ONBOARDING);

		expect(screen.queryByTestId('bottom-strip')).not.toBeInTheDocument();
	});
});
