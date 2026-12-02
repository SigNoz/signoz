import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { useAssistantPageStore } from 'container/AIAssistant/pageContext/store/useAssistantPageStore';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { render, screen } from 'tests/test-utils';

import AlertDetailsPage from '..';

const RULE_ID = 'rule-1';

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

	it('sends history as the tab on the history route', async () => {
		await renderDetails('/alerts/history');

		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'history',
		]);
	});
});
