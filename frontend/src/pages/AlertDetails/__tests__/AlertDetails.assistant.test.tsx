import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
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

jest.mock('pages/EditRules', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('container/AlertHistory', () => ({
	__esModule: true,
	default: (): null => null,
}));

function alertRoot(): unknown {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.alertruledetail,
		activeViewPath: [],
	})?.root;
}

async function renderDetails(route: string): Promise<void> {
	render(<AlertDetailsPage />, undefined, {
		initialRoute: `${route}?ruleId=${RULE_ID}`,
	});
	await expect(
		screen.findByText("Uh-oh! We couldn't find the given alert rule."),
	).resolves.toBeInTheDocument();
}

describe('AlertDetails assistant context', () => {
	beforeEach(() => {
		server.use(
			setupAuthzAdmin(),
			rest.get(`http://localhost/api/v2/rules/${RULE_ID}`, (_req, res, ctx) =>
				res(ctx.status(404), ctx.json({ status: 'error' })),
			),
		);
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('sends the rule as root and overview as the tab', async () => {
		await renderDetails('/alerts/overview');

		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.alertruledetail,
				activeViewPath: [],
			})?.root,
		).toStrictEqual({ kind: 'alert', resourceId: RULE_ID });
		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'overview',
		]);
	});

	it('names the root by the saved rule while a rename is unsaved', async () => {
		server.use(
			rest.get(`http://localhost/api/v2/rules/${RULE_ID}`, (_req, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						status: 'success',
						data: { ...defaultPostableAlertRuleV2, id: RULE_ID, alert: 'Saved name' },
					}),
				),
			),
		);
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<AlertDetailsPage />, undefined, {
			initialRoute: `/alerts/history?ruleId=${RULE_ID}`,
		});

		const nameInput = await screen.findByPlaceholderText('Enter alert rule name');
		await waitFor(() => expect(nameInput).toBeEnabled());
		await user.clear(nameInput);
		await user.type(nameInput, 'Renamed');

		expect(nameInput).toHaveValue('Renamed');
		expect(alertRoot()).toStrictEqual({
			kind: 'alert',
			resourceId: RULE_ID,
			resourceName: 'Saved name',
		});
	});

	it('sends history as the tab on the history route', async () => {
		await renderDetails('/alerts/history');

		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'history',
		]);
	});
});
