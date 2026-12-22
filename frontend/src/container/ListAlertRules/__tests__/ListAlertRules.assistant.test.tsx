import ROUTES from 'constants/routes';
import { firstDataView } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { screen } from 'tests/test-utils';

import { renderListAlertRules } from './_helpers';

const CPU = "name CONTAINS 'CPU'";

describe('ListAlertRules — assistant context', () => {
	it('adds the rule table with the applied filter and page', async () => {
		renderListAlertRules({
			initialRoute: `${ROUTES.LIST_ALL_ALERT}?query=${encodeURIComponent(CPU)}&page=2`,
		});
		await screen.findByTestId('alert-rules-list-search');

		expect(firstDataView()).toMatchObject({
			key: 'alert_rule_list',
			filter: { expression: CPU },
			pagination: { page: 2 },
		});
	});

	it('names the Recently viewed view it opened on', async () => {
		renderListAlertRules({
			initialRoute: `${ROUTES.LIST_ALL_ALERT}?view=recent`,
		});
		await screen.findByTestId('alert-rules-list-search');

		const view = firstDataView();
		expect(view?.settings).toStrictEqual([{ name: 'view', value: 'recent' }]);
		expect(view?.sort).toBeUndefined();
	});
});
