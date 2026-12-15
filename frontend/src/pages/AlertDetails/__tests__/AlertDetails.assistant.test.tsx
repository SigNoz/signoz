import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { useAssistantPageStore } from 'container/AIAssistant/pageContext/store/useAssistantPageStore';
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

	afterEach(() => {
		server.resetHandlers();
	});

	it.each([
		['/alerts/overview', 'overview'],
		['/alerts/history', 'history'],
	])('sends the rule as root on %s, with %s as the tab', async (route, tab) => {
		renderDetails(route);
		await screen.findByTestId('alert-details-root');

		expect(snapshot().root).toStrictEqual(SAVED_ROOT);
		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([tab]);
	});

	it('names the root by the saved rule while a rename is unsaved', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderDetails('/alerts/history');

		const nameInput = await screen.findByTestId('alert-name-input-field');
		await waitFor(() => expect(nameInput).toBeEnabled());
		await user.clear(nameInput);
		await user.type(nameInput, 'Renamed');

		expect(nameInput).toHaveValue('Renamed');
		expect(snapshot().root).toStrictEqual(SAVED_ROOT);
	});

	it('sends no root when the rule is not found', async () => {
		server.use(
			rest.get(RULE_URL, (_req, res, ctx) =>
				res(ctx.status(404), ctx.json({ status: 'error' })),
			),
		);
		renderDetails('/alerts/history');
		await waitFor(() => expect(document.title).toBe('Alert Not Found'));

		expect(snapshot().root).toBeUndefined();
	});
});
