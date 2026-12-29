import {
	type CreateMessageRequestV2DTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import { setAIBackendUrl } from 'api/AIAPIInstance';
import { rest, server } from 'mocks-server/server';

import { getEmptyStateChips, sendMessage } from '../chat';

const NOZ_URL = 'http://noz.test';

beforeAll(() => setAIBackendUrl(NOZ_URL));
afterAll(() => setAIBackendUrl(null));

const body: CreateMessageRequestV2DTO = {
	content: 'Why is p99 up?',
	timeContext: { capturedAtMs: 1795948200000, timeZone: 'Asia/Kolkata' },
	context: {
		page: { surface: 'dashboard.detail' },
		mentions: [{ kind: 'service', resourceId: 'cart', resourceName: 'cart' }],
	},
};

describe('ai-assistant chat API — V2', () => {
	it('asks chips for the surface with each selected tab as its own param, in order', async () => {
		let search = '';
		server.use(
			rest.get(
				`${NOZ_URL}/api/v2/assistant/empty-state/chips`,
				(req, res, ctx) => {
					search = req.url.search;
					return res(ctx.json({ chips: [] }));
				},
			),
		);

		await getEmptyStateChips({
			surface: KnownAssistantSurfaceDTO.tracedetail,
			activeViewPath: ['thread', 'formatted'],
		});

		expect(search).toBe(
			'?surface=trace.detail&active_view_path=thread&active_view_path=formatted',
		);
	});

	it('posts the V2 message body to the V2 thread', async () => {
		let posted: unknown;
		server.use(
			rest.post(
				`${NOZ_URL}/api/v2/assistant/threads/t1/messages`,
				async (req, res, ctx) => {
					posted = await req.json();
					return res(ctx.json({ executionId: 'e1' }));
				},
			),
		);

		await expect(sendMessage('t1', body)).resolves.toBe('e1');
		expect(posted).toStrictEqual(body);
	});

	it('rejoins the active execution of a busy thread only when allowed', async () => {
		server.use(
			rest.post(
				`${NOZ_URL}/api/v2/assistant/threads/:threadId/messages`,
				(_req, res, ctx) => res(ctx.status(409)),
			),
			rest.get(`${NOZ_URL}/api/v2/assistant/threads/:threadId`, (_req, res, ctx) =>
				res(ctx.json({ activeExecutionId: 'old' })),
			),
		);

		await expect(sendMessage('t1', body)).resolves.toBe('old');
		await expect(
			sendMessage('t1', body, { canReconnect: false }),
		).rejects.toMatchObject({ response: { status: 409 } });
	});
});
