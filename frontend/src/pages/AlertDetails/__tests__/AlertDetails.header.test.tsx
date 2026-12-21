import ROUTES from 'constants/routes';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { alertRulesFixture } from 'mocks-server/__mockdata__/alert_rules';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { render, screen } from 'tests/test-utils';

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

const renderDetails = (tab: string = ROUTES.ALERT_OVERVIEW): void => {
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
	});
};

describe('AlertDetails header', () => {
	it('shows the current state', async () => {
		renderDetails();

		await expect(
			screen.findByTestId('alert-current-state-badge'),
		).resolves.toHaveTextContent(/^\s*Firing$/);
	});

	it('locks renaming on the History tab', async () => {
		renderDetails(ROUTES.ALERT_HISTORY);

		await expect(
			screen.findByPlaceholderText(ALERT_NAME_PLACEHOLDER),
		).resolves.toBeDisabled();
	});

	it('leaves renaming open on the Overview tab', async () => {
		renderDetails();

		await expect(
			screen.findByPlaceholderText(ALERT_NAME_PLACEHOLDER),
		).resolves.toBeEnabled();
	});
});
