import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import {
	alertRulesFixture,
	listRulesV3Response,
} from 'mocks-server/__mockdata__/alert_rules';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { screen } from 'tests/test-utils';

import { renderListAlertRules } from './_helpers';

const CPU = "name CONTAINS 'CPU'";

describe('ListAlertRules — assistant context', () => {
	beforeEach(() => {
		server.use(
			rest.get('http://localhost/api/v3/rules', (req, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json(listRulesV3Response(alertRulesFixture, req.url.searchParams)),
				),
			),
		);
	});

	it('adds the rule table with the applied filter and page', async () => {
		renderListAlertRules({
			initialRoute: `/alerts?query=${encodeURIComponent(CPU)}&page=2`,
		});
		await screen.findByTestId('alert-rules-list-search');

		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.alertrulelist,
				activeViewPath: [],
			})?.state?.dataViews?.[0],
		).toMatchObject({
			key: 'alert_rule_list',
			filter: { expression: CPU },
			pagination: { page: 2 },
		});
	});
});
