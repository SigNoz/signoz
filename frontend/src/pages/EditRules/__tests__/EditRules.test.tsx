import { initialQueriesMap } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import {
	applySerializedParams,
	serialize,
} from 'lib/compositeQuery/serializer';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { mockNavigate } from 'tests/router-mocks';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import EditRules from '..';

describe('EditRules', () => {
	it('returns to the alerts list without the query of the rule', async () => {
		server.use(
			setupAuthzAdmin(),
			rest.get('http://localhost/api/v2/rules/rule-1', (_req, res, ctx) =>
				res(ctx.status(404), ctx.json({ status: 'error' })),
			),
		);
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const navigate = mockNavigate();
		const params = new URLSearchParams({ ruleId: 'rule-1', tab: 'rules' });
		applySerializedParams(serialize(initialQueriesMap.logs), params);
		render(<EditRules />, undefined, {
			initialRoute: `/alerts/edit?${params.toString()}`,
		});

		await user.click(await screen.findByTestId('edit-rules-return-button'));

		expect(navigate).toHaveBeenCalledWith(`${ROUTES.LIST_ALL_ALERT}?tab=rules`);
	});
});
