import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { rest, server } from 'mocks-server/server';
import { render } from 'tests/test-utils';

import ServiceTopLevelOperations from '../index';

describe('ServiceTopLevelOperations', () => {
	it('sends the service to Noz, with a slash in its name decoded', () => {
		server.use(
			rest.post('*/api/v2/services', (_req, res, ctx) =>
				res(ctx.json({ status: 'success', data: [] })),
			),
		);

		render(<ServiceTopLevelOperations />, undefined, {
			initialRoute: '/services/api%2Fworker/top-level-operations',
			routePath: ROUTES.SERVICE_TOP_LEVEL_OPERATIONS,
		});

		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.servicedetail,
				activeViewPath: [],
			}),
		).toStrictEqual({
			surface: 'service.detail',
			root: { kind: 'service', resourceId: 'api/worker' },
		});
	});
});
