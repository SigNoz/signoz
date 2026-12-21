import { FeatureKeys } from 'constants/features';
import ROUTES from 'constants/routes';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { alertRulesFixture } from 'mocks-server/__mockdata__/alert_rules';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { featureFlagsWith, render, screen } from 'tests/test-utils';

import AlertDetailsPage from '..';

jest.mock('pages/EditRules', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('container/AlertHistory', () => ({
	__esModule: true,
	default: (): null => null,
}));

const RULE = alertRulesFixture[0];
const ALERT_NAME_PLACEHOLDER = 'Enter alert rule name';

const renderDetails = (
	isFlagOn: boolean,
	tab: string = ROUTES.ALERT_OVERVIEW,
): void => {
	server.use(
		setupAuthzAdmin(),
		rest.get(`http://localhost/api/v2/rules/${RULE.id}`, (_req, res, ctx) =>
			res(ctx.status(200), ctx.json({ status: 'success', data: RULE })),
		),
		rest.get(
			`http://localhost/api/v2/rules/${RULE.id}/history/overall_status`,
			(_req, res, ctx) =>
				res(ctx.status(200), ctx.json({ status: 'success', data: [] })),
		),
	);
	render(<AlertDetailsPage />, undefined, {
		initialRoute: `${tab}?ruleId=${RULE.id}`,
		appContextOverrides: {
			featureFlags: featureFlagsWith(
				FeatureKeys.USE_NOTIFICATION_TEMPLATE,
				isFlagOn,
			),
		},
	});
};

describe('AlertDetails with the notification template flag', () => {
	it('shows the current state with the flag on', async () => {
		renderDetails(true);

		await expect(
			screen.findByTestId('alert-current-state-badge'),
		).resolves.toHaveTextContent(/^\s*Firing$/);
	});

	it('shows no current state with the flag off', async () => {
		renderDetails(false);

		await screen.findByTestId('alert-details-root');
		expect(screen.queryByTestId('alert-current-state')).not.toBeInTheDocument();
	});

	it('locks renaming on the History tab with the flag on', async () => {
		renderDetails(true, ROUTES.ALERT_HISTORY);

		await expect(
			screen.findByPlaceholderText(ALERT_NAME_PLACEHOLDER),
		).resolves.toBeDisabled();
	});

	it('leaves renaming open on the Overview tab with the flag on', async () => {
		renderDetails(true);

		await expect(
			screen.findByPlaceholderText(ALERT_NAME_PLACEHOLDER),
		).resolves.toBeEnabled();
	});

	it('leaves renaming open on the History tab with the flag off', async () => {
		renderDetails(false, ROUTES.ALERT_HISTORY);

		await expect(
			screen.findByPlaceholderText(ALERT_NAME_PLACEHOLDER),
		).resolves.toBeEnabled();
	});
});
