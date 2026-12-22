import ROUTES from 'constants/routes';
import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { defaultPostableAlertRuleV2 } from 'container/CreateAlert/constants';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import AlertDetailsPage from '..';

// The rename is in the header; the history tab only slows the render.
jest.mock('container/AlertHistory', () => ({
	__esModule: true,
	default: (): null => null,
}));

const RULE_ID = 'rule-1';
const RULE_URL = `http://localhost/api/v2/rules/${RULE_ID}`;
const SAVED_ROOT = {
	kind: 'alert',
	resourceId: RULE_ID,
	resourceName: 'Saved name',
};

function renderDetails(route: string): void {
	render(<AlertDetailsPage />, undefined, {
		initialRoute: `${route}?ruleId=${RULE_ID}`,
	});
}

describe('AlertDetails assistant context', () => {
	beforeEach(() => {
		server.use(
			setupAuthzAdmin(),
			rest.get(RULE_URL, (_req, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						status: 'success',
						data: { ...defaultPostableAlertRuleV2, id: RULE_ID, alert: 'Saved name' },
					}),
				),
			),
		);
	});

	it('names the root by the saved rule while a rename is unsaved', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderDetails(ROUTES.ALERT_HISTORY);

		const nameInput = await screen.findByTestId('alert-name-input-field');
		await waitFor(() => expect(nameInput).toBeEnabled());
		await user.clear(nameInput);
		await user.type(nameInput, 'Renamed');

		expect(nameInput).toHaveValue('Renamed');
		expect(snapshot().root).toStrictEqual(SAVED_ROOT);
	});
});
